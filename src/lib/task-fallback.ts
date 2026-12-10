import { Accelerometer } from "expo-sensors"

import type { Alarm, TaskType } from "./types"

// Nobody may ever be trapped by an alarm they can't stop. When the chosen task is impossible
// on this phone right now, the alarm switches to math, which always works.

export type ResolvedTask = { task: TaskType; note: string | null }

export const SWITCH_AFTER_MS = 10 * 60 * 1000 // after 10 minutes of ringing, offer "Switch to Math"

export async function resolveTask(alarm: Pick<Alarm, "task">): Promise<ResolvedTask> {
  if (alarm.task === "shake") {
    let available = false
    try {
      available = await Accelerometer.isAvailableAsync()
    } catch {
      available = false
    }
    if (!available) return { task: "math", note: "This phone has no motion sensor, so it’s math today." }
  }
  return { task: alarm.task, note: null }
}
