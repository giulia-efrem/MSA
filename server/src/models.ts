import { model, Schema } from "mongoose"

// The shape of each document in MongoDB. Mongoose is our "object mapping"
// (for MongoDB it's called an ODM): we work with normal objects, and it checks
// them against these schemas and stores them as documents.

// One document per phone that uses the app. There's no sign-in: the server gives
// each phone a secret key the first time it connects, and only stores a hash of it,
// so even someone who reads the database can't pretend to be that phone.
const deviceSchema = new Schema(
  {
    deviceId: { type: String, required: true, unique: true },
    tokenHash: { type: String, required: true, unique: true }, // SHA-256 of the secret key
    lastSeenAt: { type: Date, required: true },
  },
  { timestamps: true }, // adds createdAt and updatedAt automatically
)

// Stored in the "devices" collection.
export const Device = model("Device", deviceSchema)

// The wake-up tasks a wake-up can name. "colors" is new (December 2026). "scan" was removed
// from the app at the same time, but stays valid so wake-ups saved with it before keep working.
export const TASKS = ["math", "memory", "shake", "colors", "scan"]

// One document per wake-up, from every phone.
const wakeUpSchema = new Schema(
  {
    deviceId: { type: String, required: true, index: true }, // which phone sent it
    finishedAt: { type: Date, required: true }, // when the task was finished
    localDate: { type: String, required: true }, // that day on the phone's calendar, like 2026-11-24
    alarmTime: { type: String, default: null }, // the time the alarm was set for, like 07:00
    task: { type: String, enum: TASKS, default: null },
    seconds: { type: Number, required: true, min: 0 }, // how long the task took
    sleep: { type: Number, min: 1, max: 10, default: null }, // the 1 to 10 sleep grade
    // The "Still up?" check 5 minutes later: answered ("passed"), not answered in time
    // ("missed"), or null when the alarm had no check.
    wakeCheck: { type: String, enum: ["passed", "missed"], default: null },
  },
  { timestamps: true },
)

// The same phone can't have two wake-ups with the same finish time.
wakeUpSchema.index({ deviceId: 1, finishedAt: 1 }, { unique: true })

// Stored in the "wakeups" collection.
export const WakeUp = model("WakeUp", wakeUpSchema)
