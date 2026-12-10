import type { Difficulty } from "./types"

// The sums for the Math task. Every answer is a whole number above 0, because the keypad has
// no minus key and no comma.

export type Problem = { text: string; answer: number }

// The real minus sign (−), not a hyphen (-): it's as wide as + and reads better.
export const MINUS = "−"

const random = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min

// Each kind of sum, by difficulty. The × or ÷ always comes first, so the sum gives the same
// answer whether you work left to right or do × and ÷ first.
const KINDS = {
  easy: {
    // like 34 + 8
    plus: () => {
      const a = random(12, 49)
      const b = random(3, 9)
      return { text: `${a} + ${b}`, answer: a + b }
    },
    // like 52 − 7
    minus: () => {
      const a = random(21, 59)
      const b = random(3, 9)
      return { text: `${a} ${MINUS} ${b}`, answer: a - b }
    },
  },
  medium: {
    // like 47 + 36
    plus: () => {
      const a = random(23, 89)
      const b = random(14, 59)
      return { text: `${a} + ${b}`, answer: a + b }
    },
    // like 63 − 28
    minus: () => {
      const a = random(41, 99)
      const b = random(12, Math.min(59, a - 10))
      return { text: `${a} ${MINUS} ${b}`, answer: a - b }
    },
    // like 7 × 8
    times: () => {
      const a = random(4, 9)
      const b = random(4, 9)
      return { text: `${a} × ${b}`, answer: a * b }
    },
  },
  hard: {
    // like 12 × 7 + 23
    timesPlus: () => {
      const a = random(6, 14)
      const b = random(3, 9)
      const c = random(11, 49)
      return { text: `${a} × ${b} + ${c}`, answer: a * b + c }
    },
    // like 12 × 7 − 15
    timesMinus: () => {
      const a = random(6, 14)
      const b = random(3, 9)
      const c = random(11, Math.min(49, a * b - 5))
      return { text: `${a} × ${b} ${MINUS} ${c}`, answer: a * b - c }
    },
    // like 96 ÷ 8 + 23 (the division always comes out exact)
    dividePlus: () => {
      const b = random(3, 9)
      const quotient = random(4, 14)
      const c = random(11, 49)
      return { text: `${b * quotient} ÷ ${b} + ${c}`, answer: quotient + c }
    },
    // like 104 ÷ 8 − 6
    divideMinus: () => {
      const b = random(3, 9)
      const quotient = random(9, 16)
      const c = random(3, quotient - 3)
      return { text: `${b * quotient} ÷ ${b} ${MINUS} ${c}`, answer: quotient - c }
    },
  },
} satisfies Record<Difficulty, Record<string, () => Problem>>

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// `count` sums for one task. The kinds take turns in a random order, so the sums are mixed:
// easy has a + and a −, medium a +, a − and a ×, hard always has both a × and a ÷.
export function makeProblems(difficulty: Difficulty, count: number): Problem[] {
  const kinds: (() => Problem)[] = Object.values(KINDS[difficulty])
  let order = shuffle(kinds)
  // Hard has four kinds (× then +, × then −, ÷ then +, ÷ then −) for its three sums. Start with
  // one × and one ÷, so both always show up.
  if (difficulty === "hard") {
    const [timesPlus, timesMinus, dividePlus, divideMinus] = kinds
    const [times, otherTimes] = shuffle([timesPlus, timesMinus])
    const [divide, otherDivide] = shuffle([dividePlus, divideMinus])
    order = [...shuffle([times, divide]), ...shuffle([otherTimes, otherDivide])]
  }
  return Array.from({ length: count }, (_, i) => order[i % order.length]())
}

// "12 × 7 − 15" read out by a screen reader as "12 times 7 minus 15".
export function spokenSum(text: string): string {
  return text
    .replace(/×/g, "times")
    .replace(/÷/g, "divided by")
    .replace(/−/g, "minus")
    .replace(/\+/g, "plus")
}
