// Tests for the whole API, against a temporary MongoDB that lives only while the tests run
// (mongodb-memory-server). Nothing touches the real database. Run with: npm test

import assert from "node:assert/strict"
import { after, before, beforeEach, describe, it } from "node:test"

import { MongoMemoryServer } from "mongodb-memory-server"
import mongoose from "mongoose"
import request from "supertest"

import { createApp } from "../src/app.js"
import { Device, WakeUp } from "../src/models.js"

let mongo: MongoMemoryServer
const app = createApp({ log: false })

before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri(), { dbName: "alarm-test" })
})

after(async () => {
  await mongoose.disconnect()
  await mongo.stop()
})

beforeEach(async () => {
  await Device.deleteMany({})
  await WakeUp.deleteMany({})
})

// A new phone with its key.
async function newPhone(target = app): Promise<{ deviceId: string; token: string }> {
  const res = await request(target).post("/api/devices").expect(201)
  return res.body
}

function wakeUp(overrides: Record<string, unknown> = {}) {
  return {
    finishedAt: "2026-11-24T06:05:00.000Z",
    localDate: "2026-11-24",
    alarmTime: "07:00",
    task: "math",
    seconds: 95,
    sleep: null,
    wakeCheck: null,
    ...overrides,
  }
}

describe("health and registration", () => {
  it("says the database is connected", async () => {
    const res = await request(app).get("/api/health").expect(200)
    assert.deepEqual(res.body, { ok: true, database: true })
  })

  it("gives each new phone its own id and key", async () => {
    const a = await newPhone()
    const b = await newPhone()
    assert.match(a.deviceId, /^phone-/)
    assert.ok(a.token.length >= 40)
    assert.notEqual(a.deviceId, b.deviceId)
    assert.notEqual(a.token, b.token)
  })

  it("stores only a hash of the key, never the key itself", async () => {
    const { deviceId, token } = await newPhone()
    const saved = await Device.findOne({ deviceId }).lean()
    assert.ok(saved)
    assert.notEqual(saved.tokenHash, token)
    assert.equal(JSON.stringify(saved).includes(token), false)
  })
})

describe("keys (401)", () => {
  it("refuses requests without a key", async () => {
    const res = await request(app).get("/api/stats").expect(401)
    assert.equal(res.body.error, "Missing key")
  })

  it("refuses a badly formed key", async () => {
    await request(app).get("/api/stats").set("Authorization", "Bearer short").expect(401)
    await request(app).get("/api/stats").set("Authorization", "Basic abcdefghijklmnopqrstuvwxyz").expect(401)
  })

  it("refuses an unknown key", async () => {
    const res = await request(app)
      .get("/api/stats")
      .set("Authorization", `Bearer ${"x".repeat(43)}`)
      .expect(401)
    assert.equal(res.body.error, "Unknown key")
  })
})

describe("saving wake-ups", () => {
  it("refuses a batch that isn't a list of 1 to 100", async () => {
    const { token } = await newPhone()
    const send = (body: unknown) =>
      request(app).put("/api/wakeups").set("Authorization", `Bearer ${token}`).send(body as object)
    await send({}).expect(400)
    await send({ wakeUps: [] }).expect(400)
    await send({ wakeUps: "nope" }).expect(400)
    const tooMany = Array.from({ length: 101 }, (_, i) =>
      wakeUp({ finishedAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString() }),
    )
    await send({ wakeUps: tooMany }).expect(400)
  })

  it("saves the good wake-ups and lists the bad ones", async () => {
    const { token } = await newPhone()
    const res = await request(app)
      .put("/api/wakeups")
      .set("Authorization", `Bearer ${token}`)
      .send({
        wakeUps: [
          wakeUp(),
          wakeUp({ finishedAt: "not a date" }),
          wakeUp({ finishedAt: "2026-11-25T06:00:00.000Z", localDate: "25/11/2026" }),
          wakeUp({ finishedAt: "2026-11-26T06:00:00.000Z", seconds: -1 }),
          wakeUp({ finishedAt: "2026-11-27T06:00:00.000Z", sleep: 11 }),
          wakeUp({ finishedAt: "2026-11-28T06:00:00.000Z", task: "dance" }),
          wakeUp({ finishedAt: "2026-11-29T06:00:00.000Z", alarmTime: "7am" }),
          wakeUp({ finishedAt: "2026-11-30T06:00:00.000Z", localDate: "2026-11-30", sleep: 8 }),
        ],
      })
      .expect(200)
    assert.equal(res.body.saved, 2)
    assert.deepEqual(
      res.body.rejected.map((r: { index: number }) => r.index),
      [1, 2, 3, 4, 5, 6],
    )
    assert.equal(await WakeUp.countDocuments(), 2)
  })

  it("updates a wake-up sent again instead of copying it (upsert)", async () => {
    const { token } = await newPhone()
    const put = (body: object) =>
      request(app).put("/api/wakeups").set("Authorization", `Bearer ${token}`).send(body).expect(200)
    await put({ wakeUps: [wakeUp()] })
    await put({ wakeUps: [wakeUp()] }) // a retry
    await put({ wakeUps: [wakeUp({ sleep: 7 })] }) // graded later
    const rows = await WakeUp.find().lean()
    assert.equal(rows.length, 1)
    assert.equal(rows[0].sleep, 7)
  })

  it("keeps the wake-up check result, and refuses unknown ones", async () => {
    const { token } = await newPhone()
    const res = await request(app)
      .put("/api/wakeups")
      .set("Authorization", `Bearer ${token}`)
      .send({
        wakeUps: [
          wakeUp({ wakeCheck: "passed" }),
          wakeUp({ finishedAt: "2026-11-25T06:00:00.000Z", localDate: "2026-11-25", wakeCheck: "missed" }),
          wakeUp({ finishedAt: "2026-11-26T06:00:00.000Z", wakeCheck: "maybe" }),
        ],
      })
      .expect(200)
    assert.equal(res.body.saved, 2)
    assert.equal(res.body.rejected[0].index, 2)
    const list = await request(app).get("/api/wakeups").set("Authorization", `Bearer ${token}`).expect(200)
    assert.deepEqual(list.body.map((w: { wakeCheck: string }) => w.wakeCheck).sort(), ["missed", "passed"])
  })

  it("answers 400 to broken JSON and 404 to unknown addresses", async () => {
    const { token } = await newPhone()
    await request(app)
      .put("/api/wakeups")
      .set("Authorization", `Bearer ${token}`)
      .set("Content-Type", "application/json")
      .send("{ not json")
      .expect(400)
    await request(app).get("/api/nothing-here").set("Authorization", `Bearer ${token}`).expect(404)
  })
})

describe("tasks", () => {
  it("saves wake-ups with the new Colors task and keeps old Scan ones", async () => {
    const { token } = await newPhone()
    const res = await request(app)
      .put("/api/wakeups")
      .set("Authorization", `Bearer ${token}`)
      .send({
        wakeUps: [
          wakeUp({ finishedAt: "2026-12-01T06:00:00.000Z", localDate: "2026-12-01", task: "scan" }),
          wakeUp({ finishedAt: "2026-12-11T06:00:00.000Z", localDate: "2026-12-11", task: "colors" }),
          wakeUp({ finishedAt: "2026-12-12T06:00:00.000Z", localDate: "2026-12-12", task: "rainbow" }),
        ],
      })
      .expect(200)
    assert.equal(res.body.saved, 2)
    assert.deepEqual(res.body.rejected, [{ index: 2, error: "task is not a known task" }])

    const { body } = await request(app).get("/api/stats").set("Authorization", `Bearer ${token}`).expect(200)
    assert.deepEqual(
      body.recent.map((r: { task: string }) => r.task),
      ["colors", "scan"],
    )
  })

  it("the database itself accepts Colors and Scan, and refuses other tasks", async () => {
    const base = { deviceId: "phone-1", finishedAt: new Date(), localDate: "2026-12-11", seconds: 60 }
    assert.equal(new WakeUp({ ...base, task: "colors" }).validateSync(), undefined)
    assert.equal(new WakeUp({ ...base, task: "scan" }).validateSync(), undefined)
    assert.ok(new WakeUp({ ...base, task: "rainbow" }).validateSync()?.errors.task)
  })
})

describe("each phone sees only its own data", () => {
  it("keeps phones apart", async () => {
    const a = await newPhone()
    const b = await newPhone()
    await request(app)
      .put("/api/wakeups")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ wakeUps: [wakeUp()] })
      .expect(200)

    const listA = await request(app).get("/api/wakeups").set("Authorization", `Bearer ${a.token}`)
    const listB = await request(app).get("/api/wakeups").set("Authorization", `Bearer ${b.token}`)
    assert.equal(listA.body.length, 1)
    assert.equal(listB.body.length, 0)
    assert.equal("deviceId" in listA.body[0], false) // the phone id is never sent back

    const statsB = await request(app).get("/api/stats").set("Authorization", `Bearer ${b.token}`)
    assert.equal(statsB.body.wakeUps, 0)
  })

  it("can't overwrite another phone's wake-up with the same finish time", async () => {
    const a = await newPhone()
    const b = await newPhone()
    await request(app)
      .put("/api/wakeups")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ wakeUps: [wakeUp({ sleep: 9 })] })
    await request(app)
      .put("/api/wakeups")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ wakeUps: [wakeUp({ sleep: 2 })] })
    const rows = await WakeUp.find({ deviceId: a.deviceId }).lean()
    assert.equal(rows.length, 1)
    assert.equal(rows[0].sleep, 9)
  })
})

describe("deleting my data", () => {
  it("removes the wake-ups and the key", async () => {
    const a = await newPhone()
    const b = await newPhone()
    for (const phone of [a, b]) {
      await request(app)
        .put("/api/wakeups")
        .set("Authorization", `Bearer ${phone.token}`)
        .send({ wakeUps: [wakeUp()] })
    }
    await request(app).delete("/api/me").set("Authorization", `Bearer ${a.token}`).expect(204)
    assert.equal(await WakeUp.countDocuments({ deviceId: a.deviceId }), 0)
    assert.equal(await WakeUp.countDocuments({ deviceId: b.deviceId }), 1) // the other phone keeps its data
    await request(app).get("/api/stats").set("Authorization", `Bearer ${a.token}`).expect(401)
  })
})

describe("stats", () => {
  it("counts mornings, streaks, averages and wake-up checks", async () => {
    const { token } = await newPhone()
    await request(app)
      .put("/api/wakeups")
      .set("Authorization", `Bearer ${token}`)
      .send({
        wakeUps: [
          wakeUp({ finishedAt: "2026-11-20T06:00:00.000Z", localDate: "2026-11-20", seconds: 60, sleep: 6 }),
          wakeUp({
            finishedAt: "2026-11-21T06:00:00.000Z",
            localDate: "2026-11-21",
            seconds: 120,
            sleep: 8,
            wakeCheck: "passed",
          }),
          wakeUp({ finishedAt: "2026-11-22T06:00:00.000Z", localDate: "2026-11-22", seconds: 90, wakeCheck: "missed" }),
          // a gap on the 23rd, then a second wake-up on the same day
          wakeUp({ finishedAt: "2026-11-24T06:00:00.000Z", localDate: "2026-11-24", seconds: 30, wakeCheck: "passed" }),
          wakeUp({ finishedAt: "2026-11-24T14:00:00.000Z", localDate: "2026-11-24", seconds: 100 }),
        ],
      })
      .expect(200)

    const { body } = await request(app).get("/api/stats").set("Authorization", `Bearer ${token}`).expect(200)
    assert.equal(body.mornings, 4)
    assert.equal(body.wakeUps, 5)
    assert.equal(body.bestStreak, 3)
    assert.equal(body.averageSeconds, 80)
    assert.equal(body.averageSleep, 7)
    assert.deepEqual(body.wakeChecks, { passed: 2, missed: 1 })
    assert.deepEqual(body.lastGrades, [
      { date: "2026-11-20", sleep: 6 },
      { date: "2026-11-21", sleep: 8 },
    ])
    assert.equal(body.recent[0].finishedAt, "2026-11-24T14:00:00.000Z") // newest first
    assert.equal(body.recent[1].wakeCheck, "passed")
  })
})

describe("rate limits", () => {
  it("limits how many phones one network can register", async () => {
    const limited = createApp({ log: false, registerLimit: 2 })
    await request(limited).post("/api/devices").expect(201)
    await request(limited).post("/api/devices").expect(201)
    const res = await request(limited).post("/api/devices").expect(429)
    assert.match(res.body.error, /Too many new phones/)
  })

  it("limits requests per phone, not per network", async () => {
    const limited = createApp({ log: false, deviceLimit: 2 })
    const a = await newPhone(limited)
    const b = await newPhone(limited)
    await request(limited).get("/api/stats").set("Authorization", `Bearer ${a.token}`).expect(200)
    await request(limited).get("/api/stats").set("Authorization", `Bearer ${a.token}`).expect(200)
    await request(limited).get("/api/stats").set("Authorization", `Bearer ${a.token}`).expect(429)
    // Another phone on the same network still gets through.
    await request(limited).get("/api/stats").set("Authorization", `Bearer ${b.token}`).expect(200)
  })
})
