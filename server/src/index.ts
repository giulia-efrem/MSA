import cors from "cors"
import express, { type NextFunction, type Request, type Response } from "express"
import { rateLimit } from "express-rate-limit"
import helmet from "helmet"
import { networkInterfaces } from "node:os"

import { registerDevice, requireDevice } from "./auth.js"
import { connectDatabase, databaseReady, disconnectDatabase } from "./db.js"
import { Device, WakeUp } from "./models.js"
import { buildStats } from "./stats.js"

const PORT = Number(process.env.PORT) || 3000 // Render chooses the port itself
const TASKS = ["math", "memory", "shake", "scan"]
const WAKE_CHECKS = ["passed", "missed"]
const MAX_BATCH = 100 // most wake-ups accepted in one request

const app = express()

// On Render, requests arrive through its proxy, which passes on the phone's real address.
if (process.env.RENDER) app.set("trust proxy", 1)

app.use(helmet()) // standard security headers
app.use(cors()) // lets the browser preview call the API too (phones don't need it)
app.use(express.json({ limit: "64kb" })) // refuse oversized requests

// Print every request, so you can watch the app talking to the server.
app.use((req, res, next) => {
  res.on("finish", () => {
    console.log(`${new Date().toISOString()}  ${req.method} ${req.originalUrl.split("?")[0]} ${res.statusCode}`)
  })
  next()
})

// Rate limits, so one phone or script can't flood the server.
// New phones: generous, because a whole class on the same Wi-Fi shares one address.
const registerLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many new phones from this network, try again later" },
})
// Everything else: counted per phone, not per network.
const deviceLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (_req, res) => res.locals.deviceId as string,
  message: { error: "Too many requests, slow down" },
})

type WakeUpInput = {
  finishedAt: string
  localDate: string
  alarmTime: string | null
  task: string | null
  seconds: number
  sleep: number | null
  wakeCheck?: string | null
}

// Checks one wake-up sent by the app. Returns a problem message, or null if it's fine.
function checkWakeUp(item: unknown): string | null {
  if (typeof item !== "object" || item === null) return "each wake-up must be an object"
  const w = item as Record<string, unknown>
  if (typeof w.finishedAt !== "string" || Number.isNaN(Date.parse(w.finishedAt))) {
    return "finishedAt must be a date"
  }
  if (typeof w.localDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(w.localDate)) {
    return "localDate must look like 2026-11-24"
  }
  if (!Number.isInteger(w.seconds) || (w.seconds as number) < 0 || (w.seconds as number) > 86400) {
    return "seconds must be a whole number"
  }
  if (w.sleep != null && (!Number.isInteger(w.sleep) || (w.sleep as number) < 1 || (w.sleep as number) > 10)) {
    return "sleep must be from 1 to 10"
  }
  if (w.alarmTime != null && (typeof w.alarmTime !== "string" || !/^\d{2}:\d{2}$/.test(w.alarmTime))) {
    return "alarmTime must look like 07:00"
  }
  if (w.task != null && (typeof w.task !== "string" || !TASKS.includes(w.task))) {
    return "task is not a known task"
  }
  if (w.wakeCheck != null && (typeof w.wakeCheck !== "string" || !WAKE_CHECKS.includes(w.wakeCheck))) {
    return "wakeCheck must be passed or missed"
  }
  return null
}

// Is the server running, and connected to the database? (Render checks this.)
app.get("/api/health", (_req, res) => {
  const database = databaseReady()
  res.status(database ? 200 : 503).json({ ok: database, database })
})

// A new phone asks for its id and secret key, once.
app.post("/api/devices", registerLimit, async (_req, res) => {
  res.status(201).json(await registerDevice())
})

// Everything below needs a valid key.
app.use("/api", requireDevice, deviceLimit)

// Save up to 100 wake-ups at once. Sending the same wake-up again (same phone, same
// finish time) updates it instead of making a copy, so the app can retry safely and
// resend a wake-up after you grade your sleep. One bad wake-up never blocks the rest.
app.put("/api/wakeups", async (req, res) => {
  const items: unknown = req.body?.wakeUps
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_BATCH) {
    res.status(400).json({ error: `send wakeUps as a list of 1 to ${MAX_BATCH}` })
    return
  }

  const deviceId = res.locals.deviceId as string
  const rejected: { index: number; error: string }[] = []
  const valid: WakeUpInput[] = []
  items.forEach((item, index) => {
    const problem = checkWakeUp(item)
    if (problem) rejected.push({ index, error: problem })
    else valid.push(item as WakeUpInput)
  })

  if (valid.length > 0) {
    await WakeUp.bulkWrite(
      valid.map((w) => ({
        updateOne: {
          filter: { deviceId, finishedAt: new Date(w.finishedAt) },
          update: {
            $set: {
              localDate: w.localDate,
              alarmTime: w.alarmTime ?? null,
              task: w.task ?? null,
              seconds: w.seconds,
              sleep: w.sleep ?? null,
              wakeCheck: w.wakeCheck ?? null,
            },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    )
  }

  res.json({ saved: valid.length, rejected })
})

// The latest wake-ups of this phone.
app.get("/api/wakeups", async (_req, res) => {
  const rows = await WakeUp.find({ deviceId: res.locals.deviceId })
    .sort({ finishedAt: -1 })
    .limit(50)
    .select("-_id -__v -deviceId")
    .lean()
  res.json(rows)
})

// Averages, streaks and the last grades of this phone, for the "Your mornings" screen.
app.get("/api/stats", async (_req, res) => {
  const rows = await WakeUp.find({ deviceId: res.locals.deviceId }).sort({ finishedAt: 1 }).lean()
  res.json(buildStats(rows))
})

// Deletes everything this phone ever sent, and its key.
app.delete("/api/me", async (_req, res) => {
  const deviceId = res.locals.deviceId as string
  await WakeUp.deleteMany({ deviceId })
  await Device.deleteOne({ deviceId })
  res.status(204).end()
})

// Unknown address.
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" })
})

// Anything unexpected: answer with an error instead of crashing.
app.use((error: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (error.type === "entity.too.large") {
    res.status(413).json({ error: "Request too large" })
    return
  }
  if (error.status === 400) {
    res.status(400).json({ error: "The request isn't valid JSON" })
    return
  }
  console.error(error)
  res.status(500).json({ error: "Something went wrong on the server" })
})

// Connect to MongoDB first, then start listening.
try {
  await connectDatabase()
} catch (error) {
  console.error("Could not connect to MongoDB:", (error as Error).message)
  console.error("Check MONGODB_URI (server/.env on a laptop, Environment tab on Render).")
  process.exit(1)
}

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Alarm server running on port ${PORT}`)
  if (process.env.RENDER) return
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === "IPv4" && !address.internal) {
        console.log(`  Phones on your Wi-Fi can reach it at http://${address.address}:${PORT}`)
      }
    }
  }
})

// Render stops the old server when it deploys a new version: finish open requests first.
process.on("SIGTERM", () => {
  server.close(() => {
    disconnectDatabase().finally(() => process.exit(0))
  })
})
