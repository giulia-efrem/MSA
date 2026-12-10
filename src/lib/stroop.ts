import type { Difficulty } from "./types"

// The Colors task (a "Stroop test"): a color word, like PINK, written in a different ink
// color, like blue. Reading the word is automatic, so naming the ink takes real attention.

// Four sunrise colors: the sun, the morning sky, the dusk and the sunrise pink. They were
// picked with a color-blindness simulation (red-blind, green-blind and blue-blind vision)
// so every pair still looks clearly different, and there's no red and green pair. All of them
// are easy to read on the dark night background (contrast 6:1 or more).
export const INKS = [
  { name: "Yellow", color: "#FFD552" },
  { name: "Blue", color: "#8DD9FF" },
  { name: "Purple", color: "#A87FFF" },
  { name: "Pink", color: "#FF729E" },
] as const

export type InkName = (typeof INKS)[number]["name"]

// What to tap: the color of the ink, or the color the word names.
export type Ask = "ink" | "word"

export type Round = { word: InkName; ink: InkName; ask: Ask }

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]

export function inkColor(name: InkName): string {
  return INKS.find((ink) => ink.name === name)?.color ?? INKS[0].color
}

// A new round. The word and the ink are never the same color. Compared with the round
// before, both the word and the ink change, so you can see that a new round has started.
// Only hard mixes in "Tap the word" rounds.
export function makeRound(difficulty: Difficulty, previous: Round | null = null): Round {
  const names = INKS.map((ink) => ink.name)
  const word = pick(names.filter((name) => name !== previous?.word))
  const ink = pick(names.filter((name) => name !== word && name !== previous?.ink))
  const ask: Ask = difficulty === "hard" && Math.random() < 0.5 ? "word" : "ink"
  return { word, ink, ask }
}

export function rightAnswer(round: Round): InkName {
  return round.ask === "ink" ? round.ink : round.word
}

export function instruction(ask: Ask): string {
  return ask === "ink" ? "Tap the ink color" : "Tap the word"
}

// What a screen reader says about a round: the instruction, the word and its ink color.
export function spokenRound(round: Round): string {
  return `${instruction(round.ask)}. The word ${round.word}, in ${round.ink.toLowerCase()} ink.`
}
