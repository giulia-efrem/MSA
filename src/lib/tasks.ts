import type { Ionicons } from "@expo/vector-icons"
import type { ComponentProps } from "react"

import type { Difficulty, RecordedTask, TaskType } from "./types"

type IconName = ComponentProps<typeof Ionicons>["name"]

export type TaskInfo = {
  type: TaskType
  title: string
  description: string
  icon: IconName
  color: string // each task has its own color from the sunrise sky
}

export const TASKS: TaskInfo[] = [
  {
    type: "math",
    title: "Math",
    description: "Solve a few sums to switch your brain on",
    icon: "calculator-outline",
    color: "#FFB27A",
  },
  {
    type: "memory",
    title: "Memory",
    description: "Repeat a pattern of glowing tiles",
    icon: "grid-outline",
    color: "#B9A8FF",
  },
  {
    type: "shake",
    title: "Shake",
    description: "Shake your phone until the bar fills up",
    icon: "phone-portrait-outline",
    color: "#F7A6C8",
  },
  {
    type: "colors",
    title: "Colors",
    description: "Tap the color of the ink, not the word",
    icon: "color-palette-outline",
    color: "#8CC8FF",
  },
]

export function taskInfo(type: TaskType): TaskInfo {
  return TASKS.find((task) => task.type === type) ?? TASKS[0]
}

// What a saved wake-up shows on "Your mornings". Wake-ups from older versions of the app can
// still say "scan": they keep their own name and icon instead of pretending to be math.
export function recordedTaskInfo(type: RecordedTask): Pick<TaskInfo, "title" | "icon" | "color"> {
  if (type === "scan") return { title: "Scan a code", icon: "qr-code-outline", color: "#9C9FC4" }
  return taskInfo(type)
}

export const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
]

// How hard each task is at each difficulty. Tweak these numbers freely.
export const MATH_PROBLEMS: Record<Difficulty, number> = { easy: 2, medium: 3, hard: 3 }
export const MEMORY_LENGTH: Record<Difficulty, number> = { easy: 4, medium: 5, hard: 7 }
export const SHAKE_TARGET: Record<Difficulty, number> = { easy: 20, medium: 40, hard: 60 }
export const COLORS_ROUNDS: Record<Difficulty, number> = { easy: 5, medium: 8, hard: 10 }

// If the person stops making progress for this many seconds, they start the task over.
export const IDLE_SECONDS: Record<TaskType, number> = {
  math: 30,
  memory: 30,
  shake: 20,
  colors: 30,
}

export function difficultyHint(task: TaskType, difficulty: Difficulty): string {
  switch (task) {
    case "math":
      return {
        easy: `${MATH_PROBLEMS.easy} sums with + and −`,
        medium: `${MATH_PROBLEMS.medium} sums with +, − and ×`,
        hard: `${MATH_PROBLEMS.hard} two-step sums with × and ÷`,
      }[difficulty]
    case "memory":
      return `A pattern of ${MEMORY_LENGTH[difficulty]} tiles`
    case "shake":
      return `${SHAKE_TARGET[difficulty]} shakes`
    case "colors":
      return difficulty === "hard"
        ? `${COLORS_ROUNDS.hard} rounds, tap the ink color or the word, as it says`
        : `${COLORS_ROUNDS[difficulty]} rounds, tap the ink color`
  }
}
