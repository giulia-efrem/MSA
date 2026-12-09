import type { NextFunction, Request, Response } from "express"
import { createHash, randomBytes, randomUUID } from "node:crypto"

import { Device } from "./models.js"

// No accounts: each phone gets its own random secret key and sends it with every
// request as "Authorization: Bearer <key>". The key is the only way to read or
// change that phone's data.

const DAY_MS = 24 * 60 * 60 * 1000

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

// Makes a new phone id and secret key (256 random bits, impossible to guess).
export async function registerDevice(): Promise<{ deviceId: string; token: string }> {
  const deviceId = `phone-${randomUUID()}`
  const token = randomBytes(32).toString("base64url")
  await Device.create({ deviceId, tokenHash: hashToken(token), lastSeenAt: new Date() })
  return { deviceId, token }
}

// Lets a request through only with a valid key, and tells the route which phone it is
// (res.locals.deviceId). Never trusts a phone id sent in the request itself.
export async function requireDevice(req: Request, res: Response, next: NextFunction): Promise<void> {
  const match = /^Bearer ([A-Za-z0-9_-]{20,200})$/.exec(req.get("authorization") ?? "")
  if (!match) {
    res.status(401).json({ error: "Missing key" })
    return
  }
  const device = await Device.findOne({ tokenHash: hashToken(match[1]) }).lean()
  if (!device) {
    res.status(401).json({ error: "Unknown key" })
    return
  }
  // Remember when the phone was last seen, at most once a day to keep writes low.
  if (Date.now() - device.lastSeenAt.getTime() > DAY_MS) {
    await Device.updateOne({ _id: device._id }, { $set: { lastSeenAt: new Date() } })
  }
  res.locals.deviceId = device.deviceId
  next()
}
