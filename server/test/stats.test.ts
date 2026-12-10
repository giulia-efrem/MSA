// Tests for the numbers on the "Your mornings" screen, without a database.

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { checkWakeUp } from "../src/app.js"
import { buildStats } from "../src/stats.js"

const row = (localDate: string, extra: Record<string, unknown> = {}) => ({
  finishedAt: new Date(`${localDate}T06:00:00.000Z`),
  localDate,
  seconds: 60,
  ...extra,
})

describe("buildStats", () => {
  it("returns empty numbers when there are no wake-ups", () => {
    const stats = buildStats([])
    assert.equal(stats.mornings, 0)
    assert.equal(stats.bestStreak, 0)
    assert.equal(stats.averageSeconds, null)
    assert.equal(stats.averageSleep, null)
    assert.deepEqual(stats.wakeChecks, { passed: 0, missed: 0 })
  })

  it("counts a streak across the end of a month and a year", () => {
    const stats = buildStats([row("2026-12-30"), row("2026-12-31"), row("2027-01-01"), row("2027-01-03")])
    assert.equal(stats.bestStreak, 3)
  })

  it("averages only the last 7 sleep grades", () => {
    const rows = Array.from({ length: 9 }, (_, i) =>
      row(`2026-11-${String(i + 1).padStart(2, "0")}`, { sleep: i < 2 ? 1 : 10 }),
    )
    assert.equal(buildStats(rows).averageSleep, 10)
    assert.equal(buildStats(rows).lastGrades.length, 7)
  })
})

describe("checkWakeUp", () => {
  const good = {
    finishedAt: "2026-11-24T06:05:00.000Z",
    localDate: "2026-11-24",
    alarmTime: "07:00",
    task: "math",
    seconds: 95,
    sleep: 7,
    wakeCheck: "passed",
  }

  it("accepts a correct wake-up, with or without the optional parts", () => {
    assert.equal(checkWakeUp(good), null)
    assert.equal(checkWakeUp({ ...good, alarmTime: null, task: null, sleep: null, wakeCheck: null }), null)
    const { wakeCheck: _left, ...olderApp } = good // older app versions don't send wakeCheck
    assert.equal(checkWakeUp(olderApp), null)
  })

  it("explains what is wrong", () => {
    assert.match(checkWakeUp(null) ?? "", /object/)
    assert.match(checkWakeUp({ ...good, seconds: 1.5 }) ?? "", /seconds/)
    assert.match(checkWakeUp({ ...good, seconds: 90000 }) ?? "", /seconds/)
    assert.match(checkWakeUp({ ...good, sleep: 0 }) ?? "", /sleep/)
    assert.match(checkWakeUp({ ...good, wakeCheck: true }) ?? "", /wakeCheck/)
  })

  it("accepts every task, the new Colors task and the old Scan task too", () => {
    for (const task of ["math", "memory", "shake", "colors", "scan"]) {
      assert.equal(checkWakeUp({ ...good, task }), null, task)
    }
  })

  it("refuses unknown tasks", () => {
    assert.match(checkWakeUp({ ...good, task: "dance" }) ?? "", /task/)
    assert.match(checkWakeUp({ ...good, task: "Colors" }) ?? "", /task/) // names are lowercase
    assert.match(checkWakeUp({ ...good, task: 3 }) ?? "", /task/)
  })
})
