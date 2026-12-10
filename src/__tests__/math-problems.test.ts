// The Math task's sums: the right kinds for each difficulty, and always a whole answer above 0
// (the keypad has no minus key).

import { makeProblems, MINUS, spokenSum, type Problem } from "@/lib/math-problems"
import { difficultyHint, MATH_PROBLEMS } from "@/lib/tasks"
import type { Difficulty } from "@/lib/types"

// Works a sum out the way it's written: × and ÷ first, then + and − from left to right.
// Also checks every division comes out exact.
function solve(text: string): number {
  const tokens = text.split(" ")
  const terms: (number | string)[] = [Number(tokens[0])]
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i]
    const n = Number(tokens[i + 1])
    if (op === "×" || op === "÷") {
      const left = terms.pop() as number
      if (op === "÷") expect(left % n).toBe(0)
      terms.push(op === "×" ? left * n : left / n)
    } else {
      terms.push(op, n)
    }
  }
  let total = terms[0] as number
  for (let i = 1; i < terms.length; i += 2) {
    total = terms[i] === "+" ? total + (terms[i + 1] as number) : total - (terms[i + 1] as number)
  }
  return total
}

const operators = (p: Problem) => p.text.split(" ").filter((_, i) => i % 2 === 1)

function many(difficulty: Difficulty, rounds = 300): Problem[][] {
  return Array.from({ length: rounds }, () => makeProblems(difficulty, MATH_PROBLEMS[difficulty]))
}

describe("math sums", () => {
  it.each(["easy", "medium", "hard"] as const)(
    "%s: the answer is right, whole, above 0 and fits the keypad",
    (difficulty) => {
      for (const problem of many(difficulty).flat()) {
        expect(solve(problem.text)).toBe(problem.answer)
        expect(Number.isInteger(problem.answer)).toBe(true)
        expect(problem.answer).toBeGreaterThan(0)
        expect(String(problem.answer).length).toBeLessThanOrEqual(4)
      }
    },
  )

  it("keeps the same number of sums as before: 2, 3 and 3", () => {
    expect(MATH_PROBLEMS).toEqual({ easy: 2, medium: 3, hard: 3 })
    expect(makeProblems("hard", MATH_PROBLEMS.hard)).toHaveLength(3)
  })

  it("easy: one + sum and one − sum", () => {
    for (const problems of many("easy")) {
      expect(problems.map(operators).flat().sort()).toEqual(["+", MINUS].sort())
    }
  })

  it("medium: one +, one − and one × sum", () => {
    for (const problems of many("medium")) {
      expect(problems.map(operators).flat().sort()).toEqual(["+", MINUS, "×"].sort())
    }
  })

  it("hard: two steps each, × or ÷ first, and always at least one × and one ÷", () => {
    for (const problems of many("hard")) {
      for (const problem of problems) {
        const [first, second] = operators(problem)
        expect(operators(problem)).toHaveLength(2)
        expect(["×", "÷"]).toContain(first)
        expect(["+", MINUS]).toContain(second)
      }
      const firsts = problems.map((p) => operators(p)[0])
      expect(firsts).toContain("×")
      expect(firsts).toContain("÷")
    }
  })

  it("uses every kind of hard sum", () => {
    const kinds = new Set(many("hard").flat().map((p) => operators(p).join(" ")))
    expect([...kinds].sort()).toEqual([`× +`, `× ${MINUS}`, `÷ +`, `÷ ${MINUS}`].sort())
  })

  it("the “Still up?” check is one easy sum", () => {
    for (let i = 0; i < 100; i++) {
      const [problem, ...rest] = makeProblems("easy", 1)
      expect(rest).toHaveLength(0)
      expect(operators(problem)).toHaveLength(1)
      expect(["+", MINUS]).toContain(operators(problem)[0])
    }
  })

  it("reads sums out in words for TalkBack", () => {
    expect(spokenSum(`12 × 7 ${MINUS} 15`)).toBe("12 times 7 minus 15")
    expect(spokenSum("96 ÷ 8 + 23")).toBe("96 divided by 8 plus 23")
    expect(spokenSum(`52 ${MINUS} 7`)).toBe("52 minus 7")
  })

  it("describes each difficulty in the editor", () => {
    expect(difficultyHint("math", "easy")).toBe("2 sums with + and −")
    expect(difficultyHint("math", "medium")).toBe("3 sums with +, − and ×")
    expect(difficultyHint("math", "hard")).toBe("3 two-step sums with × and ÷")
  })
})
