// The Colors task (a Stroop test): its colors, its rounds, and the screen.

import { fireEvent, render, screen } from "@testing-library/react-native"
import * as Haptics from "expo-haptics"
import { AccessibilityInfo } from "react-native"

import { ColorsTask } from "@/components/tasks/colors-task"
import { colors } from "@/constants/theme"
import { INKS, makeRound, rightAnswer, spokenRound, type Round } from "@/lib/stroop"
import { COLORS_ROUNDS, difficultyHint, IDLE_SECONDS, taskInfo } from "@/lib/tasks"

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}))

// WCAG contrast between two colors like "#FFD552".
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe("the four colors", () => {
  it("are four different sunrise colors, without red and green", () => {
    expect(INKS.map((ink) => ink.name)).toEqual(["Yellow", "Blue", "Purple", "Pink"])
    expect(new Set(INKS.map((ink) => ink.color)).size).toBe(4)
    const names = INKS.map((ink) => ink.name.toLowerCase())
    expect(names).not.toContain("red")
    expect(names).not.toContain("green")
  })

  it("are easy to read on the night background and under dark button text", () => {
    for (const ink of INKS) {
      expect(contrast(ink.color, colors.night)).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe("rounds", () => {
  it("never writes a word in its own color, and changes both from one round to the next", () => {
    let previous: Round | null = null
    for (let i = 0; i < 500; i++) {
      const round: Round = makeRound("hard", previous)
      expect(round.word).not.toBe(round.ink)
      if (previous) {
        expect(round.word).not.toBe(previous.word)
        expect(round.ink).not.toBe(previous.ink)
      }
      previous = round
    }
  })

  it("easy and medium always ask for the ink, hard mixes in the word", () => {
    const asks = (difficulty: "easy" | "medium" | "hard") =>
      new Set(Array.from({ length: 200 }, () => makeRound(difficulty).ask))
    expect([...asks("easy")]).toEqual(["ink"])
    expect([...asks("medium")]).toEqual(["ink"])
    expect([...asks("hard")].sort()).toEqual(["ink", "word"])
  })

  it("knows the right answer and says the round out loud", () => {
    const round: Round = { word: "Blue", ink: "Yellow", ask: "ink" }
    expect(rightAnswer(round)).toBe("Yellow")
    expect(rightAnswer({ ...round, ask: "word" })).toBe("Blue")
    expect(spokenRound(round)).toBe("Tap the ink color. The word Blue, in yellow ink.")
    expect(spokenRound({ ...round, ask: "word" })).toBe("Tap the word. The word Blue, in yellow ink.")
  })

  it("has 5, 8 and 10 rounds, 30 seconds before starting over, and its own icon", () => {
    expect(COLORS_ROUNDS).toEqual({ easy: 5, medium: 8, hard: 10 })
    expect(IDLE_SECONDS.colors).toBe(IDLE_SECONDS.math)
    expect(taskInfo("colors")).toEqual(
      expect.objectContaining({ title: "Colors", icon: "color-palette-outline" }),
    )
    expect(difficultyHint("colors", "easy")).toBe("5 rounds, tap the ink color")
    expect(difficultyHint("colors", "hard")).toMatch(/^10 rounds, tap the ink color or the word/)
  })
})

// The round on screen, read from what TalkBack would say.
function shownRound(): Round {
  const label: string = screen.getByLabelText(/^Tap the .* ink\.$/).props.accessibilityLabel
  const [, ask, word, ink] = /^Tap the (ink color|word)\. The word (\w+), in (\w+) ink\.$/.exec(label)!
  const name = (lower: string) => INKS.find((i) => i.name.toLowerCase() === lower.toLowerCase())!.name
  return { ask: ask === "word" ? "word" : "ink", word: name(word), ink: name(ink) }
}

const wrongAnswer = (round: Round) => INKS.find((ink) => ink.name !== rightAnswer(round))!.name

describe("Colors task screen", () => {
  let announce: jest.SpyInstance

  beforeEach(() => {
    jest.clearAllMocks()
    announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {})
  })

  afterEach(() => announce.mockRestore())

  it("shows the word in a different ink, four named color buttons and the progress", async () => {
    await render(<ColorsTask difficulty="easy" onActivity={jest.fn()} onComplete={jest.fn()} />)
    expect(screen.getByText(/Tap the/)).toBeTruthy()
    expect(screen.getByLabelText("Round 1 of 5")).toBeTruthy()
    const round = shownRound()
    const word = screen.getByText(round.word.toUpperCase())
    expect(word.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ color: INKS.find((i) => i.name === round.ink)!.color })]),
    )
    for (const ink of INKS) {
      expect(screen.getByRole("button", { name: ink.name })).toBeTruthy()
      expect(screen.getByText(ink.name)).toBeTruthy()
    }
  })

  it("a right tap moves on, a wrong tap shakes, vibrates and goes back one round", async () => {
    const onActivity = jest.fn()
    await render(<ColorsTask difficulty="medium" onActivity={onActivity} onComplete={jest.fn()} />)

    await fireEvent.press(screen.getByRole("button", { name: rightAnswer(shownRound()) }))
    await fireEvent.press(screen.getByRole("button", { name: rightAnswer(shownRound()) }))
    expect(screen.getByLabelText("Round 3 of 8")).toBeTruthy()
    expect(announce).toHaveBeenLastCalledWith(expect.stringMatching(/^Correct\. Round 3 of 8\. Tap the ink color\. The word/))

    await fireEvent.press(screen.getByRole("button", { name: wrongAnswer(shownRound()) }))
    expect(screen.getByLabelText("Round 2 of 8")).toBeTruthy()
    expect(screen.getByText("Not quite, back one round")).toBeTruthy()
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error)
    expect(announce).toHaveBeenLastCalledWith(expect.stringMatching(/^Not quite, back one round\. Round 2 of 8\. /))
    expect(onActivity).toHaveBeenCalledTimes(3) // every tap counts as activity, right or wrong
  })

  it("never goes below the first round", async () => {
    await render(<ColorsTask difficulty="easy" onActivity={jest.fn()} onComplete={jest.fn()} />)
    await fireEvent.press(screen.getByRole("button", { name: wrongAnswer(shownRound()) }))
    expect(screen.getByLabelText("Round 1 of 5")).toBeTruthy()
  })

  it.each([
    ["easy", 5],
    ["medium", 8],
    ["hard", 10],
  ] as const)("%s: %i right taps finish the task, once", async (difficulty, rounds) => {
    const onComplete = jest.fn()
    await render(<ColorsTask difficulty={difficulty} onActivity={jest.fn()} onComplete={onComplete} />)
    const asked = new Set<string>()
    for (let i = 1; i <= rounds; i++) {
      expect(screen.getByLabelText(`Round ${i} of ${rounds}`)).toBeTruthy()
      const round = shownRound()
      asked.add(round.ask)
      expect(onComplete).not.toHaveBeenCalled()
      await fireEvent.press(screen.getByRole("button", { name: rightAnswer(round) }))
    }
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Success)
    // Taps after the end change nothing.
    await fireEvent.press(screen.getByRole("button", { name: "Yellow" }))
    expect(onComplete).toHaveBeenCalledTimes(1)
    if (difficulty !== "hard") expect([...asked]).toEqual(["ink"])
  })

  it("hard: follows “Tap the word” rounds too", async () => {
    const random = jest.spyOn(Math, "random").mockReturnValue(0.1) // below 0.5: every round asks for the word
    try {
      await render(<ColorsTask difficulty="hard" onActivity={jest.fn()} onComplete={jest.fn()} />)
      expect(screen.getByText("word")).toBeTruthy()
      const first = shownRound()
      expect(first.ask).toBe("word")
      await fireEvent.press(screen.getByRole("button", { name: first.word }))
      expect(screen.getByLabelText("Round 2 of 10")).toBeTruthy()
      // Tapping the ink color is wrong in a "Tap the word" round.
      await fireEvent.press(screen.getByRole("button", { name: shownRound().ink }))
      expect(screen.getByLabelText("Round 1 of 10")).toBeTruthy()
      expect(screen.getByText("Not quite, back one round")).toBeTruthy()
    } finally {
      random.mockRestore()
    }
  })
})
