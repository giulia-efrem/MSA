import AsyncStorage from "@react-native-async-storage/async-storage"

import type { AlarmKind } from "./alarm-service"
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
    return raw ? (JSON.parse(raw) as RingSession) : null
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

// "Start the task" was pressed on Android's ringing screen, but the app's own ringing screen is
// already open: when the alarm starts, Android can bring the app forward for a moment, and the
// app opens its ringing screen then. That screen read the session before, so it's told directly.
type StartTaskListener = (nativeId: string) => void
const startTaskListeners = new Set<StartTaskListener>()

export function onStartTaskRequest(listener: StartTaskListener): () => void {
  startTaskListeners.add(listener)
  return () => {
    startTaskListeners.delete(listener)
  }
}

export function requestStartTask(nativeId: string): void {
  for (const listener of startTaskListeners) listener(nativeId)
}
