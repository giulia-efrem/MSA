// The weekday mapping for the alarm library, sleep grades, and the "You're up" messages.

import AsyncStorage from "@react-native-async-storage/async-storage"

import { pickWakeMessage } from "@/lib/messages"
import { averageSleep, gradeReply, gradeWord } from "@/lib/score"
import type { WakeRecord } from "@/lib/types"
import { fromIsoWeekday, toIsoWeekdays } from "@/lib/weekdays"

describe("weekday mapping (app 0-6, Sunday first → library 1-7, Monday first)", () => {
  it("maps Sunday to 7 and keeps Monday to Saturday", () => {
    expect(toIsoWeekdays([0])).toEqual([7])
    expect(toIsoWeekdays([1, 2, 3, 4, 5, 6])).toEqual([1, 2, 3, 4, 5, 6])
  })

  it("sorts, removes repeats and ignores anything that isn't a day", () => {
    expect(toIsoWeekdays([5, 0, 1, 1, 7, -1, 2.5])).toEqual([1, 5, 7])
    expect(toIsoWeekdays([])).toEqual([])
  })

  it("maps back the other way", () => {
    expect(fromIsoWeekday(7)).toBe(0)
    expect(fromIsoWeekday(1)).toBe(1)
    for (let day = 0; day <= 6; day++) expect(fromIsoWeekday(toIsoWeekdays([day])[0])).toBe(day)
  })
})

describe("sleep grades", () => {
  const graded = (sleep?: number): WakeRecord => ({
    alarmId: "a1",
    finishedAt: new Date(2026, 0, 1).toISOString(),
    seconds: 30,
    sleep,
  })

  it("names every grade", () => {
    expect(gradeWord(10)).toBe("Perfect sleep")
    expect(gradeWord(8)).toBe("Great night")
    expect(gradeWord(6)).toBe("Good night")
    expect(gradeWord(4)).toBe("Okay night")
    expect(gradeWord(1)).toBe("Rough night")
    expect(gradeReply(3)).toMatch(/gentle/)
  })

  it("averages the last 7 grades, skipping wake-ups without one", () => {
    expect(averageSleep([])).toBeNull()
    expect(averageSleep([graded(), graded()])).toBeNull()
    expect(averageSleep([graded(7), graded(), graded(8)])).toBe(7.5)
    const many = [1, 1, 10, 10, 10, 10, 10, 10, 10].map((s) => graded(s))
    expect(averageSleep(many)).toBe(10)
    expect(averageSleep([graded(7), graded(8), graded(8)])).toBe(7.7)
  })
})

describe("pickWakeMessage", () => {
  const input = {
    hour: 7,
    minute: 0,
    beforeSunrise: false,
    weekend: false,
    streak: 1,
    seconds: 120,
    weather: null,
  }

  beforeEach(() => AsyncStorage.clear())

  it("celebrates streak milestones first", async () => {
    expect(await pickWakeMessage({ ...input, streak: 7 })).toBe("A whole week of mornings. Unstoppable.")
  })

  it("never repeats the previous message", async () => {
    let previous = await pickWakeMessage(input)
    for (let i = 0; i < 30; i++) {
      const next = await pickWakeMessage(input)
      expect(next).not.toBe(previous)
      previous = next
    }
  })

  it("doesn't show the same milestone twice in a row", async () => {
    const first = await pickWakeMessage({ ...input, streak: 3 })
    const second = await pickWakeMessage({ ...input, streak: 3 })
    expect(first).toMatch(/streak is born/)
    expect(second).not.toBe(first)
  })

  it("can mention cold weather", async () => {
    const cold = {
      kind: "clear" as const,
      label: "Clear",
      temperature: -4,
      clouds: 0,
      intensity: 0,
      latitude: 44.4,
      longitude: 26.1,
      fetchedAt: 0,
    }
    const seen = new Set<string>()
    for (let i = 0; i < 80; i++) seen.add(await pickWakeMessage({ ...input, weather: cold }))
    expect([...seen].some((m) => m.includes("-4°"))).toBe(true)
  })
})
