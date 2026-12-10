// Times, next rings and streaks. The tests run in the Europe/Bucharest time zone
// (jest.setup-tz.js), which has daylight saving time, like Romania.

import {
  currentStreak,
  describeDays,
  describeNext,
  displayTime,
  displayTimeText,
  formatDuration,
  formatTime,
  nextRing,
  timeParts,
} from "@/lib/time"
import type { Alarm, WakeRecord } from "@/lib/types"

const alarm = (overrides: Partial<Alarm> = {}): Alarm => ({
  id: "a1",
  hour: 7,
  minute: 0,
  label: "",
  days: [],
  enabled: true,
  task: "math",
  difficulty: "medium",
  wakeCheck: true,
  ...overrides,
})

// A local date and time, like new Date(2026, 11, 9, 6, 30) but easier to read.
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi)

describe("the test time zone", () => {
  it("has daylight saving time (otherwise the DST tests below prove nothing)", () => {
    expect(at(2026, 1, 15).getTimezoneOffset()).not.toBe(at(2026, 7, 15).getTimezoneOffset())
  })
})

describe("nextRing", () => {
  it("rings later today if the time hasn't passed yet", () => {
    expect(nextRing(alarm({ hour: 7 }), at(2026, 12, 9, 6, 30))).toEqual(at(2026, 12, 9, 7, 0))
  })

  it("rings tomorrow if the time has passed (one-time alarm)", () => {
    expect(nextRing(alarm({ hour: 7 }), at(2026, 12, 9, 7, 0))).toEqual(at(2026, 12, 10, 7, 0))
  })

  it("crosses midnight", () => {
    expect(nextRing(alarm({ hour: 0, minute: 5 }), at(2026, 12, 9, 23, 50))).toEqual(
      at(2026, 12, 10, 0, 5),
    )
  })

  it("crosses the end of the year", () => {
    expect(nextRing(alarm({ hour: 6 }), at(2026, 12, 31, 22))).toEqual(at(2027, 1, 1, 6))
  })

  it("skips to the next chosen weekday", () => {
    // 2026-12-11 is a Friday. A weekdays alarm after Friday's ring goes to Monday the 14th.
    const weekdays = alarm({ hour: 7, days: [1, 2, 3, 4, 5] })
    expect(nextRing(weekdays, at(2026, 12, 11, 8))).toEqual(at(2026, 12, 14, 7))
  })

  it("handles Sunday (day 0)", () => {
    const sundays = alarm({ hour: 9, days: [0] })
    expect(nextRing(sundays, at(2026, 12, 9, 12))).toEqual(at(2026, 12, 13, 9)) // Sunday the 13th
  })

  it("waits a whole week when only today is chosen and the time has passed", () => {
    const wednesdays = alarm({ hour: 7, days: [3] })
    expect(nextRing(wednesdays, at(2026, 12, 9, 7, 1))).toEqual(at(2026, 12, 16, 7)) // next Wednesday
  })

  it("keeps the same clock time across the spring daylight saving change", () => {
    // In 2027 the clocks go forward on Sunday 28 March at 03:00.
    const ring = nextRing(alarm({ hour: 7, days: [0] }), at(2027, 3, 27, 12))
    expect(ring.getDate()).toBe(28)
    expect(ring.getHours()).toBe(7)
    expect(ring.getMinutes()).toBe(0)
  })

  it("keeps the same clock time across the autumn daylight saving change", () => {
    // In 2027 the clocks go back on Sunday 31 October at 04:00.
    const ring = nextRing(alarm({ hour: 7, days: [0] }), at(2027, 10, 30, 12))
    expect(ring.getDate()).toBe(31)
    expect(ring.getHours()).toBe(7)
  })

  it("gives a time that exists when the alarm is set inside the skipped spring hour", () => {
    // 03:30 doesn't exist on 28 March 2027. The alarm still rings, at a real time, that day.
    const ring = nextRing(alarm({ hour: 3, minute: 30 }), at(2027, 3, 28, 1))
    expect(ring.getDate()).toBe(28)
    expect(ring > at(2027, 3, 28, 1)).toBe(true)
  })
})

describe("describeDays and describeNext", () => {
  it("names common day sets", () => {
    expect(describeDays([])).toBe("Once")
    expect(describeDays([0, 1, 2, 3, 4, 5, 6])).toBe("Every day")
    expect(describeDays([1, 2, 3, 4, 5])).toBe("Weekdays")
    expect(describeDays([6, 0])).toBe("Weekends")
    expect(describeDays([0, 1])).toBe("Mon, Sun")
  })

  it("counts down to the next ring", () => {
    const now = at(2026, 12, 9, 22, 0)
    expect(describeNext(at(2026, 12, 9, 22, 30), now)).toBe("Rings in 30 min")
    expect(describeNext(at(2026, 12, 10, 7, 5), now)).toBe("Rings tomorrow, in 9 h 5 min")
    expect(describeNext(at(2026, 12, 12, 7), now)).toBe("Rings on Saturday")
  })
})

describe("12 and 24 hour times", () => {
  it("keeps saved times in 24 hours", () => {
    expect(formatTime(7, 5)).toBe("07:05")
  })

  it("shows 24 hour times", () => {
    expect(displayTime(17, 30, true)).toBe("17:30")
    expect(timeParts(7, 0, true)).toEqual({ time: "07:00", period: null })
  })

  it("shows 12 hour times, including midnight and noon", () => {
    expect(displayTime(17, 30, false)).toBe("5:30 PM")
    expect(displayTime(0, 15, false)).toBe("12:15 AM")
    expect(displayTime(12, 0, false)).toBe("12:00 PM")
    expect(timeParts(7, 0, false)).toEqual({ time: "7:00", period: "AM" })
  })

  it("converts saved times for display", () => {
    expect(displayTimeText("19:45", false)).toBe("7:45 PM")
    expect(displayTimeText("not a time", false)).toBe("not a time")
  })

  it("formats how long a task took", () => {
    expect(formatDuration(42)).toBe("42 s")
    expect(formatDuration(120)).toBe("2 min")
    expect(formatDuration(95)).toBe("1 min 35 s")
  })
})

describe("currentStreak", () => {
  const woke = (d: Date): WakeRecord => ({ alarmId: "a1", finishedAt: d.toISOString(), seconds: 60 })

  it("is 0 without wake-ups", () => {
    expect(currentStreak([], at(2026, 12, 9, 9))).toBe(0)
  })

  it("counts mornings in a row up to today", () => {
    const records = [woke(at(2026, 12, 7, 7)), woke(at(2026, 12, 8, 7)), woke(at(2026, 12, 9, 7))]
    expect(currentStreak(records, at(2026, 12, 9, 9))).toBe(3)
  })

  it("still counts yesterday's streak before today's alarm", () => {
    const records = [woke(at(2026, 12, 7, 7)), woke(at(2026, 12, 8, 7))]
    expect(currentStreak(records, at(2026, 12, 9, 6))).toBe(2)
  })

  it("stops at a missed day", () => {
    const records = [woke(at(2026, 12, 5, 7)), woke(at(2026, 12, 7, 7)), woke(at(2026, 12, 8, 7))]
    expect(currentStreak(records, at(2026, 12, 8, 9))).toBe(2)
  })

  it("counts two wake-ups on one day once", () => {
    const records = [woke(at(2026, 12, 8, 7)), woke(at(2026, 12, 8, 14)), woke(at(2026, 12, 9, 7))]
    expect(currentStreak(records, at(2026, 12, 9, 9))).toBe(2)
  })

  it("counts across the daylight saving change", () => {
    const records = [woke(at(2027, 3, 27, 7)), woke(at(2027, 3, 28, 7)), woke(at(2027, 3, 29, 7))]
    expect(currentStreak(records, at(2027, 3, 29, 9))).toBe(3)
  })
})
