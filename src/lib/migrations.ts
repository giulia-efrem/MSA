import type { Alarm, Settings, TaskType } from "./types"

// Fixes data saved on the phone by older versions of the app, when it's loaded.

// The "Scan a code" task was removed in December 2026, and "Colors" took its place.
// Alarms, settings and a ringing alarm saved with "scan" switch to "colors". Saved wake-ups
// keep "scan": they really happened with that task.

type OldTask = TaskType | "scan"
const newTask = (task: OldTask): TaskType => (task === "scan" ? "colors" : task)

// An alarm as older versions saved it: maybe with the Scan task and the code it looked for.
export type SavedAlarm = Omit<Alarm, "task"> & { task: OldTask; scanCode?: string }

export function migrateAlarm(saved: SavedAlarm): Alarm {
  if (saved.task !== "scan" && !("scanCode" in saved)) return saved as Alarm
  const alarm = { ...saved, task: newTask(saved.task) }
  delete alarm.scanCode // the scanned code isn't needed any more, so it isn't kept either
  return alarm
}

export function migrateSettings(saved: Omit<Settings, "defaultTask"> & { defaultTask: OldTask }): Settings {
  return { ...saved, defaultTask: newTask(saved.defaultTask) }
}

// The task of an alarm that was ringing when the app was updated.
export function migrateTask(task: OldTask | null): TaskType | null {
  return task === null ? null : newTask(task)
}
