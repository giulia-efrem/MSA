export type TaskType = "math" | "memory" | "shake" | "colors"

// The task saved with a wake-up. Wake-ups from older versions of the app can still say "scan"
// (the Scan a code task was removed in December 2026); they stay as they were.
export type RecordedTask = TaskType | "scan"

export type Difficulty = "easy" | "medium" | "hard"

export type Alarm = {
  id: string
  hour: number // 0 to 23
  minute: number // 0 to 59
  label: string
  days: number[] // 0 = Sunday ... 6 = Saturday. Empty means it rings once.
  enabled: boolean
  task: TaskType
  difficulty: Difficulty
  wakeCheck: boolean // ask again a few minutes later if you're still up
}

export type WakeRecord = {
  alarmId: string
  finishedAt: string // ISO date string
  seconds: number // time from the alarm starting to the task being done
  sleep?: number // how you graded your sleep, 1 to 10 (empty if you skipped it)
  alarmTime?: string // the time the alarm was set for, like "07:00", kept even if the alarm is deleted
  task?: RecordedTask // the task that stopped it
  wakeCheck?: WakeCheckResult // how the "Still up?" check 5 minutes later went (empty if there was none)
}

// "passed": you answered the "Still up?" question. "missed": nobody answered it within 30 minutes.
export type WakeCheckResult = "passed" | "missed"

// Your preferences from the Settings screen, saved on the phone.
export type Settings = {
  onboarded: boolean // the welcome screens were shown once
  defaultTask: TaskType // the task new alarms start with
  defaultDifficulty: Difficulty
  vibration: boolean // vibrate while the alarm rings
}

// Every task screen receives these props from the ringing screen.
export type TaskProps = {
  difficulty: Difficulty
  onActivity: () => void // call whenever the person makes progress
  onComplete: () => void // call once when the task is finished
}