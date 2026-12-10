// The Scan task was removed: alarms, settings and a ringing alarm saved with "scan" become
// "colors" when the app starts. Saved wake-ups keep "scan".

import AsyncStorage from "@react-native-async-storage/async-storage"

import { migrateAlarm, type SavedAlarm } from "@/lib/migrations"
import { loadSession } from "@/lib/session"
import { DEFAULT_SETTINGS, loadSettings } from "@/lib/settings"
import { loadAlarms, loadRecords } from "@/lib/storage"
import { recordedTaskInfo } from "@/lib/tasks"

const oldAlarm = (overrides: Partial<SavedAlarm> = {}): SavedAlarm => ({
  id: "a1",
  hour: 7,
  minute: 0,
  label: "Lecture",
  days: [1, 2, 3, 4, 5],
  enabled: true,
  task: "math",
  difficulty: "hard",
  wakeCheck: true,
  ...overrides,
})

const stored = async (key: string) => JSON.parse((await AsyncStorage.getItem(key)) ?? "null")

beforeEach(() => AsyncStorage.clear())

describe("migrating saved data from before Colors", () => {
  it("turns a scan alarm into a colors alarm and forgets its code", () => {
    const alarm = migrateAlarm(oldAlarm({ task: "scan", scanCode: "kitchen" }))
    expect(alarm).toEqual({ ...oldAlarm(), task: "colors" })
    expect(alarm).not.toHaveProperty("scanCode")
  })

  it("leaves other alarms exactly as they are", () => {
    const math = oldAlarm()
    expect(migrateAlarm(math)).toBe(math)
  })

  it("migrates the saved alarms when the app starts, and saves the result", async () => {
    await AsyncStorage.setItem(
      "wake:alarms",
      JSON.stringify([oldAlarm({ task: "scan", scanCode: "kitchen" }), oldAlarm({ id: "a2", task: "shake" })]),
    )
    const alarms = await loadAlarms()
    expect(alarms.map((a) => a.task)).toEqual(["colors", "shake"])
    expect(alarms[0]).not.toHaveProperty("scanCode")
    expect((await stored("wake:alarms")).map((a: SavedAlarm) => a.task)).toEqual(["colors", "shake"])
    expect(JSON.stringify(await stored("wake:alarms"))).not.toContain("kitchen")
  })

  it("doesn't write anything when there is nothing to change", async () => {
    await AsyncStorage.setItem("wake:alarms", JSON.stringify([oldAlarm()]))
    const setItem = jest.spyOn(AsyncStorage, "setItem")
    setItem.mockClear() // the pretend storage counts every earlier save too
    expect(await loadAlarms()).toEqual([oldAlarm()])
    expect(setItem).not.toHaveBeenCalled()
  })

  it("turns the default task “scan” in Settings into “colors”, keeping the rest", async () => {
    await AsyncStorage.setItem(
      "wake:settings",
      JSON.stringify({ onboarded: true, defaultTask: "scan", defaultDifficulty: "easy", vibration: false }),
    )
    const settings = await loadSettings()
    expect(settings).toEqual({ onboarded: true, defaultTask: "colors", defaultDifficulty: "easy", vibration: false })
    expect((await stored("wake:settings")).defaultTask).toBe("colors")
  })

  it("still gives the defaults when nothing is saved", async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it("carries on with Colors if a scan alarm was ringing during the update", async () => {
    await AsyncStorage.setItem(
      "wake:session",
      JSON.stringify({ nativeId: "alarm-a1", alarmId: "a1", kind: "alarm", startedAt: 1, phase: "task", task: "scan", restarts: 0 }),
    )
    expect((await loadSession())?.task).toBe("colors")
  })

  it("keeps old wake-ups with the Scan task as they are, and shows them as Scan", async () => {
    const records = [{ alarmId: "a1", finishedAt: "2026-12-01T05:00:00.000Z", seconds: 80, task: "scan" }]
    await AsyncStorage.setItem("wake:records", JSON.stringify(records))
    expect(await loadRecords()).toEqual(records)
    expect(recordedTaskInfo("scan").title).toBe("Scan a code")
    expect(recordedTaskInfo("colors").title).toBe("Colors")
  })
})
