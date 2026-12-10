import AsyncStorage from "@react-native-async-storage/async-storage"

import type { AlarmKind } from "./alarm-service"
import { migrateTask } from "./migrations"
import type { TaskType } from "./types"

// The alarm that is ringing right now, saved on the phone. If the app is closed in the middle
// of the task (or the phone kills it), opening it again goes straight back to the same task,
// with the same start time and the same count of restarts.

export type RingSession = {
  nativeId: string // the native alarm that is ringing, like "alarm-abc123"
  alarmId: string // the app alarm it belongs to
  kind: AlarmKind
  startedAt: number // when the alarm started ringing (ms since 1970)
  phase: "ringing" | "task"
  task: TaskType | null // the task being done (after any switch to math)
  restarts: number // how often the person stopped for too long and had to start the task over
}

const KEY = "wake:session"

export async function loadSession(): Promise<RingSession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as RingSession
    // An alarm that was ringing with the removed Scan task carries on with Colors.
    return { ...saved, task: migrateTask(saved.task) }
  } catch {
    return null
  }
}

export async function saveSession(session: RingSession): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(session))
  } catch (error) {
    console.warn("Could not save the ringing session", error)
  }
}

export async function clearSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY)
  } catch {
    // nothing to do
  }
}

const MAX_AGE_MS = 12 * 60 * 60 * 1000

// The saved session for this native alarm, or a fresh one if it's a different alarm
// (or the same alarm ringing on another day). `since` is when the alarm started ringing.
export async function sessionFor(
  target: { nativeId: string; alarmId: string; kind: AlarmKind },
  since: number | null = null,
  now: number = Date.now(),
): Promise<RingSession> {
  const saved = await loadSession()
  const sameRing =
    saved !== null &&
    saved.nativeId === target.nativeId &&
    now - saved.startedAt < MAX_AGE_MS &&
    (since === null || saved.startedAt >= since - 60_000)
  if (saved && sameRing) return saved
  const fresh: RingSession = {
    ...target,
    startedAt: since ?? now,
    phase: "ringing",
    task: null,
    restarts: 0,
  }
  await saveSession(fresh)
  return fresh
}

// "Start the task" was pressed on Android's ringing screen. The session on the phone says so, but
// the app's ringing screen is also told directly, for two cases:
// - it's already open: when the alarm starts, Android can bring the app forward for a moment,
//   and the app opens its ringing screen then. That screen read the session before.
// - saving the session failed (the phone couldn't write to its storage). The request is kept
//   here for a minute, and the ringing screen takes it when it opens.
type StartTaskListener = (nativeId: string) => void
const startTaskListeners = new Set<StartTaskListener>()

export function onStartTaskRequest(listener: StartTaskListener): () => void {
  startTaskListeners.add(listener)
  return () => {
    startTaskListeners.delete(listener)
  }
}

const START_REQUEST_MS = 60_000
const startRequests = new Map<string, number>()

export function requestStartTask(nativeId: string): void {
  startRequests.set(nativeId, Date.now())
  for (const listener of startTaskListeners) listener(nativeId)
}

// True if "Start the task" was pressed for this alarm in the last minute. Forgets it after.
export function takeStartTaskRequest(nativeId: string): boolean {
  const at = startRequests.get(nativeId)
  startRequests.delete(nativeId)
  return at !== undefined && Date.now() - at < START_REQUEST_MS
}
