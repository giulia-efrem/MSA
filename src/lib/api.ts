import AsyncStorage from "@react-native-async-storage/async-storage"
import Constants from "expo-constants"

import { formatTime } from "./time"
import type { Alarm, RecordedTask, WakeRecord } from "./types"

// Everything that talks to our own backend (the server folder) lives here.
// The phone keeps working without it: wake-ups are saved on the phone first,
// then sent to the server whenever it can be reached.

const LOCAL_PORT = 3000
const TIMEOUT_MS = 15_000 // a normal request
const WAKE_UP_MS = 70_000 // Render's free server sleeps when idle and takes about a minute to wake
const BATCH = 50 // wake-ups sent per request

// Where the server is. The online address comes from EXPO_PUBLIC_API_URL (in the
// .env file, or in eas.json for installable builds). Without it, while developing,
// the app looks for the server on the same laptop as Expo, at port 3000.
export function serverAddress(): string | null {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  const host = Constants.expoConfig?.hostUri?.split(":")[0]
  return host ? `http://${host}:${LOCAL_PORT}` : null
}

// True when the server runs on a laptop on the same Wi-Fi, not online.
export function isLocalServer(): boolean {
  return serverAddress()?.startsWith("http://") ?? false
}

// ---------- This phone's id and secret key ----------

// The server gives each phone an id and a secret key the first time it connects.
// They're stored per server address, so switching servers starts fresh there.
type Credentials = { deviceId: string; token: string }

const credentialsKey = (base: string) => `wake:device:${base}`
const loading = new Map<string, Promise<Credentials>>()
let registrations = 0 // goes up each time the server hands this phone a new key

function getCredentials(base: string): Promise<Credentials> {
  let pending = loading.get(base)
  if (!pending) {
    pending = (async () => {
      const saved = await AsyncStorage.getItem(credentialsKey(base))
      if (saved) return JSON.parse(saved) as Credentials
      const response = await timedFetch(`${base}/api/devices`, { method: "POST" }, WAKE_UP_MS)
      if (response.status !== 201) throw new Error(`Server answered ${response.status}`)
      const credentials = (await response.json()) as Credentials
      await AsyncStorage.setItem(credentialsKey(base), JSON.stringify(credentials))
      registrations++
      // Tidy up what older versions of the app stored.
      AsyncStorage.multiRemove(["wake:deviceId", "wake:synced"]).catch(() => {})
      return credentials
    })()
    loading.set(base, pending)
    pending.catch(() => loading.delete(base)) // offline: try again next time
  }
  return pending
}

async function forgetCredentials(base: string): Promise<void> {
  loading.delete(base)
  const saved = await AsyncStorage.getItem(credentialsKey(base))
  const old = saved ? (JSON.parse(saved) as Credentials) : null
  await AsyncStorage.multiRemove([credentialsKey(base), ...(old ? [syncedKey(old.deviceId)] : [])])
}

// ---------- Requests ----------

// fetch that gives up after a while, so the app never hangs on a request.
async function timedFetch(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

type RequestOptions = { body?: unknown; timeoutMs?: number }

// Sends a request with this phone's key. If the server no longer knows the key
// (for example its database was reset), the phone gets a new one and tries once more.
async function request(
  method: "GET" | "PUT" | "DELETE",
  path: string,
  { body, timeoutMs = TIMEOUT_MS }: RequestOptions = {},
): Promise<Response> {
  const base = serverAddress()
  if (!base) throw new Error("No server address")

  for (let attempt = 0; ; attempt++) {
    const { token } = await getCredentials(base)
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
    if (body !== undefined) headers["Content-Type"] = "application/json"
    const response = await timedFetch(
      `${base}${path}`,
      { method, headers, body: body === undefined ? undefined : JSON.stringify(body) },
      timeoutMs,
    )
    if (response.status !== 401 || attempt > 0) return response
    await forgetCredentials(base)
  }
}

// Wakes the online server up in the background (the app calls it when it opens),
// so it's ready by the time the phone needs it.
export async function warmUpServer(): Promise<void> {
  const base = serverAddress()
  if (!base || isLocalServer()) return
  try {
    await timedFetch(`${base}/api/health`, { method: "GET" }, WAKE_UP_MS)
  } catch {
    // Offline: nothing to do, syncing tries again later.
  }
}

// ---------- Syncing wake-ups ----------

// The phone's calendar day, like "2026-11-24".
function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Remembers what each wake-up looked like the last time the server saved it,
// so only new or changed wake-ups (like a new sleep grade) are sent again.
const syncedKey = (deviceId: string) => `wake:synced:${deviceId}`
// (Wake-ups without a check keep the same fingerprint as older versions of the app,
// so updating the app doesn't send everything again.)
export const fingerprint = (r: WakeRecord) =>
  `${r.seconds}|${r.sleep ?? ""}${r.wakeCheck ? `|${r.wakeCheck}` : ""}`

// After "Delete my data", older wake-ups stay on the phone but are never sent again.
const SYNC_FROM_KEY = "wake:syncFrom"

function toServer(record: WakeRecord, alarms: Alarm[]) {
  const alarm = alarms.find((a) => a.id === record.alarmId)
  return {
    finishedAt: record.finishedAt,
    localDate: localDate(new Date(record.finishedAt)),
    alarmTime: record.alarmTime ?? (alarm ? formatTime(alarm.hour, alarm.minute) : null),
    task: record.task ?? alarm?.task ?? null,
    seconds: record.seconds,
    sleep: record.sleep ?? null,
    wakeCheck: record.wakeCheck ?? null,
  }
}

async function syncOnce(records: WakeRecord[], alarms: Alarm[]): Promise<void> {
  const base = serverAddress()
  if (!base) return

  let deviceId: string
  try {
    deviceId = (await getCredentials(base)).deviceId
  } catch {
    return // the server isn't reachable right now, so try again next time
  }

  const syncFrom = (await AsyncStorage.getItem(SYNC_FROM_KEY)) ?? ""
  const synced: Record<string, string> = JSON.parse(
    (await AsyncStorage.getItem(syncedKey(deviceId))) ?? "{}",
  )
  const pending = records.filter(
    (r) => r.finishedAt > syncFrom && synced[r.finishedAt] !== fingerprint(r),
  )

  for (let i = 0; i < pending.length; i += BATCH) {
    const chunk = pending.slice(i, i + BATCH)
    try {
      const response = await request("PUT", "/api/wakeups", {
        body: { wakeUps: chunk.map((r) => toServer(r, alarms)) },
      })
      if (!response.ok) return
    } catch {
      return // offline or timed out: the rest goes next time
    }
    // Saved (or refused for good as invalid, which retrying can't fix).
    for (const r of chunk) synced[r.finishedAt] = fingerprint(r)
    await AsyncStorage.setItem(syncedKey(deviceId), JSON.stringify(synced))
  }
}

// Sends any new or changed wake-ups to the server. If it's already busy sending,
// it runs once more afterwards with the newest list, so nothing gets skipped.
type SyncData = { records: WakeRecord[]; alarms: Alarm[] }
let running: Promise<void> | null = null
let queued: SyncData | null = null
let latest: SyncData | null = null

export function syncWakeUps(records: WakeRecord[], alarms: Alarm[]): Promise<void> {
  queued = latest = { records, alarms }
  if (!running) {
    running = (async () => {
      while (queued) {
        const next: SyncData = queued
        queued = null
        const before = registrations
        await syncOnce(next.records, next.alarms)
        // The server forgot this phone and gave it a new key: send everything again.
        if (registrations !== before && !queued) queued = next
      }
      running = null
    })()
  }
  return running
}

// ---------- Your mornings ----------

// What the server sends back for the "Your mornings" screen.
export type Stats = {
  mornings: number
  wakeUps: number
  averageSleep: number | null
  bestStreak: number
  averageSeconds: number | null
  lastGrades: { date: string; sleep: number }[]
  wakeChecks?: { passed: number; missed: number } // older servers don't send this
  recent: {
    finishedAt: string
    date: string
    alarmTime: string | null
    task: RecordedTask | null // older wake-ups can still say "scan"
    seconds: number
    sleep: number | null
    wakeCheck?: "passed" | "missed" | null
  }[]
}

export async function fetchStats(): Promise<Stats> {
  const before = registrations
  let response = await request("GET", "/api/stats", { timeoutMs: WAKE_UP_MS })
  if (registrations !== before && latest) {
    // The server forgot this phone (for example a new database): it just got a new key,
    // so send its wake-ups again before showing the numbers.
    await syncWakeUps(latest.records, latest.alarms)
    response = await request("GET", "/api/stats", { timeoutMs: WAKE_UP_MS })
  }
  if (!response.ok) throw new Error(`Server answered ${response.status}`)
  return (await response.json()) as Stats
}

// Deletes everything this phone sent to the server. Wake-ups stay on the phone,
// but the ones that exist now are never sent again.
export async function deleteMyData(): Promise<void> {
  const base = serverAddress()
  if (!base) throw new Error("No server address")
  const response = await request("DELETE", "/api/me", { timeoutMs: WAKE_UP_MS })
  if (response.status !== 204) throw new Error(`Server answered ${response.status}`)
  await AsyncStorage.setItem(SYNC_FROM_KEY, new Date().toISOString())
  await forgetCredentials(base)
}
