// The Math task screen: type the answer on the keypad, a wrong answer keeps you on the same sum.

import { fireEvent, render, screen } from "@testing-library/react-native"

import { MathTask } from "@/components/tasks/math-task"

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}))

// The sum on screen, worked out (× and ÷ first, like the task writes them).
function shownAnswer(): string {
  const text = screen.getByLabelText(/^What is /).props.children as string
  const tokens = text.split(" ")
  let total = Number(tokens[0])
  let i = 1
  if (tokens[1] === "×" || tokens[1] === "÷") {
    total = tokens[1] === "×" ? total * Number(tokens[2]) : total / Number(tokens[2])
    i = 3
  }
  for (; i < tokens.length; i += 2) {
    total = tokens[i] === "+" ? total + Number(tokens[i + 1]) : total - Number(tokens[i + 1])
  }
  return String(total)
}

async function type(answer: string) {
  for (const digit of answer) await fireEvent.press(screen.getByLabelText(digit))
  await fireEvent.press(screen.getByLabelText("Check answer"))
}

describe("Math task", () => {
  it.each(["easy", "medium", "hard"] as const)("%s: solving every sum finishes the task", async (difficulty) => {
    const onComplete = jest.fn()
    const onActivity = jest.fn()
    await render(<MathTask difficulty={difficulty} onActivity={onActivity} onComplete={onComplete} />)
    const total = difficulty === "easy" ? 2 : 3
    for (let sum = 1; sum <= total; sum++) {
      expect(screen.getByLabelText(`Sum ${sum} of ${total}`)).toBeTruthy()
      await type(shownAnswer())
    }
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onActivity).toHaveBeenCalled()
  })

  it("a wrong answer keeps the same sum", async () => {
    const onComplete = jest.fn()
    await render(<MathTask difficulty="medium" onActivity={jest.fn()} onComplete={onComplete} />)
    const before = screen.getByLabelText(/^What is /).props.accessibilityLabel
    await type("0") // never right: every answer is above 0
    expect(screen.getByLabelText("Sum 1 of 3")).toBeTruthy()
    expect(screen.getByLabelText(/^What is /).props.accessibilityLabel).toBe(before)
    expect(onComplete).not.toHaveBeenCalled()
  })

  it("the “Still up?” check asks one sum", async () => {
    const onComplete = jest.fn()
    await render(<MathTask difficulty="easy" count={1} onActivity={jest.fn()} onComplete={onComplete} />)
    expect(screen.getByLabelText("Sum 1 of 1")).toBeTruthy()
    expect(screen.getByLabelText(/^What is \d+ (plus|minus) \d+\?$/)).toBeTruthy()
    await type(shownAnswer())
    expect(onComplete).toHaveBeenCalledTimes(1)
  })
})
