// alarm-service.ts with the alarm library replaced by a pretend one: what gets scheduled,
// what is left alone, what is cancelled. The pretend phone keeps its alarms in a Map.

import type { Alarm } from "@/lib/types"

type Scheduled = { id: string; weekdays?: number[]; timestamp?: number; [key: string]: unknown }

type Occurrence = { alarmId: string; phase: string; scheduledFor: number }

function fakePhone() {
  const alarms = new Map<string, Scheduled>()
  const permissions = { canScheduleExactAlarms: true }
  // What has rung: the library keeps one record per ring ("occurrence").
  const occurrences: Occurrence[] = []
  // What is ringing right now (null: nothing).
  const ringing: { current: { id: string; state: string } | null } = { current: null }
  const native = {
    alarms,
    permissions,
    getScheduledAlarmsAsync: jest.fn(async () => [...alarms.values()]),
    scheduleAlarmAsync: jest.fn(async (input: Scheduled) => {
      alarms.set(input.id, input)
      return input
    }),
    cancelAlarmAsync: jest.fn(async (id: string) => {
      alarms.delete(id)
    }),
    getPermissionsAsync: jest.fn(async () => ({ ...permissions })),
    occurrences,
    completeNativeAlarmAsync: jest.fn(async (id: string) => {
      for (const o of occurrences) if (o.alarmId === id && o.phase === "ringing") o.phase = "completed"
    }),
    getAlarmOccurrencesAsync: jest.fn(async () => occurrences.map((o) => ({ ...o }))),
    scheduleNativeAlarmBackupAsync: jest.fn(async (alarmId: string) => ({ alarmId, scheduled: true })),
    ringing,
    getCurrentAlarmContextAsync: jest.fn(async () => ringing.current),
  }
  return native
}

const alarm = (overrides: Partial<Alarm> = {}): Alarm => ({
  id: "a1",
  hour: 7,
  minute: 0,
  label: "",
  days: [1, 2, 3, 4, 5],
  enabled: true,
  task: "math",
  difficulty: "medium",
  wakeCheck: true,
  ...overrides,
})

describe("syncAlarms in the Android app", () => {
  let service: typeof import("@/lib/alarm-service")
  let phone: ReturnType<typeof fakePhone>

  beforeEach(() => {
    jest.resetModules()
    phone = fakePhone()
    jest.doMock("@/lib/native-alarms", () => ({
      IN_EXPO_GO: false,
      IS_PREVIEW: false,
      getNativeAlarms: () => phone,
    }))
    jest.doMock("expo-intent-launcher", () => ({ startActivityAsync: jest.fn(), ActivityAction: {} }))
    service = require("@/lib/alarm-service")
  })

  it("schedules a repeating alarm on ISO weekdays, with no stop button and no time limit", async () => {
    await service.syncAlarms([alarm({ days: [0, 1, 5], label: "Lecture" })])
    const input = phone.alarms.get("alarm-a1")
    expect(input).toEqual(
      expect.objectContaining({
        id: "alarm-a1",
        hour: 7,
        minute: 0,
        title: "Lecture",
        weekdays: [1, 5, 7],
      }),
    )
    expect(input?.timestamp).toBeUndefined()
    expect(input?.ios).toEqual(expect.objectContaining({ alertActionMode: "openAppOnly" }))
    expect(input?.android).toEqual(
      expect.objectContaining({ maxRingDurationSeconds: 0, soundName: "wakeup_chime", alertBody: "Task: Math" }),
    )
  })

  it("schedules a one-time alarm at an exact moment, titled “Time to get up”", async () => {
    await service.syncAlarms([alarm({ days: [] })])
    const input = phone.alarms.get("alarm-a1")
    expect(typeof input?.timestamp).toBe("number")
    expect(input?.weekdays).toBeUndefined()
    expect(input?.title).toBe("Time to get up")
  })

  it("leaves unchanged alarms alone", async () => {
    const list = [alarm(), alarm({ id: "a2", hour: 8 })]
    await service.syncAlarms(list)
    expect(phone.scheduleAlarmAsync).toHaveBeenCalledTimes(2)
    await service.syncAlarms(list)
    await service.syncAlarms(list.map((a) => ({ ...a }))) // same values, new objects
    expect(phone.scheduleAlarmAsync).toHaveBeenCalledTimes(2)
    expect(phone.cancelAlarmAsync).not.toHaveBeenCalled()
  })

  it("reschedules only the alarm that changed", async () => {
    await service.syncAlarms([alarm(), alarm({ id: "a2", hour: 8 })])
    phone.scheduleAlarmAsync.mockClear()
    await service.syncAlarms([alarm({ minute: 30 }), alarm({ id: "a2", hour: 8 })])
    expect(phone.scheduleAlarmAsync).toHaveBeenCalledTimes(1)
    expect(phone.alarms.get("alarm-a1")?.minute).toBe(30)
  })

  it("cancels alarms that were switched off or deleted", async () => {
    await service.syncAlarms([alarm(), alarm({ id: "a2" })])
    await service.syncAlarms([alarm({ enabled: false })])
    expect(phone.cancelAlarmAsync).toHaveBeenCalledWith("alarm-a1")
    expect(phone.cancelAlarmAsync).toHaveBeenCalledWith("alarm-a2")
    expect(phone.alarms.size).toBe(0)
  })

  it("puts back an alarm the phone lost", async () => {
    await service.syncAlarms([alarm()])
    phone.alarms.clear() // for example a one-time alarm whose time passed while the phone was off
    await service.syncAlarms([alarm()])
    expect(phone.alarms.has("alarm-a1")).toBe(true)
  })

  it("removes leftover alarms the app doesn't know, but not checks or tests", async () => {
    phone.alarms.set("alarm-ghost", { id: "alarm-ghost" })
    phone.alarms.set("check-a1", { id: "check-a1" })
    phone.alarms.set("test-a1", { id: "test-a1" })
    await service.syncAlarms([alarm()])
    expect(phone.alarms.has("alarm-ghost")).toBe(false)
    expect(phone.alarms.has("check-a1")).toBe(true)
    expect(phone.alarms.has("test-a1")).toBe(true)
  })

  it("reschedules when vibration is switched off", async () => {
    await service.syncAlarms([alarm()], { vibrate: true })
    await service.syncAlarms([alarm()], { vibrate: false })
    expect(phone.scheduleAlarmAsync).toHaveBeenCalledTimes(2)
    expect(phone.alarms.get("alarm-a1")?.android).toEqual(expect.objectContaining({ vibrate: false }))
  })

  it("schedules nothing without the exact alarm permission, then catches up", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {})
    phone.permissions.canScheduleExactAlarms = false
    await service.syncAlarms([alarm()])
    expect(phone.alarms.size).toBe(0)
    phone.permissions.canScheduleExactAlarms = true
    await service.syncAlarms([alarm()])
    expect(phone.alarms.has("alarm-a1")).toBe(true)
    warn.mockRestore()
  })

  it("falls back to Math for a scan alarm without a code", async () => {
    await service.syncAlarms([alarm({ task: "scan" })])
    expect(phone.alarms.get("alarm-a1")?.android).toEqual(expect.objectContaining({ alertBody: "Task: Math" }))
  })

  it("runs syncs one after another and ends with the newest list", async () => {
    await Promise.all([
      service.syncAlarms([alarm({ hour: 5 })]),
      service.syncAlarms([alarm({ hour: 6 })]),
      service.syncAlarms([alarm({ hour: 9 })]),
    ])
    expect(phone.alarms.get("alarm-a1")?.hour).toBe(9)
  })

  it("makes the wake-up check ring for at most 30 minutes", () => {
    const input = service.nativeAlarmInput(alarm(), "check", { at: new Date(2030, 0, 1, 7, 5) })
    expect(input.title).toBe("Still up?")
    expect(input.id).toBe("check-a1")
    expect(input.android?.maxRingDurationSeconds).toBe(30 * 60)
    expect(input.ios?.stopIntentBehavior).toBe("recordOnly")
  })

  it("rings an alarm again if another alarm took over and was finished", async () => {
    const now = Date.now()
    phone.occurrences.push(
      // The alarm started ringing, then its "Still up?" check from earlier took over.
      { alarmId: "alarm-a2", phase: "ringing", scheduledFor: now - 60_000 },
      { alarmId: "check-a1", phase: "ringing", scheduledFor: now - 30_000 },
      // Old ones that must stay quiet: a finished alarm, a check that rang its 30 minutes,
      // an alarm from yesterday, and something that isn't ours.
      { alarmId: "alarm-a3", phase: "completed", scheduledFor: now - 60_000 },
      { alarmId: "check-a4", phase: "ringing", scheduledFor: now - 31 * 60_000 },
      { alarmId: "alarm-a5", phase: "ringing", scheduledFor: now - 24 * 60 * 60_000 },
      { alarmId: "other", phase: "ringing", scheduledFor: now },
    )
    await service.completeAlarm("check-a1")
    expect(phone.completeNativeAlarmAsync).toHaveBeenCalledWith("check-a1")
    expect(phone.scheduleNativeAlarmBackupAsync).toHaveBeenCalledTimes(1)
    expect(phone.scheduleNativeAlarmBackupAsync).toHaveBeenCalledWith("alarm-a2", 2)
  })

  it("doesn't ring anything again when nothing was interrupted", async () => {
    phone.occurrences.push({ alarmId: "alarm-a1", phase: "ringing", scheduledFor: Date.now() })
    await service.completeAlarm("alarm-a1")
    expect(phone.scheduleNativeAlarmBackupAsync).not.toHaveBeenCalled()
  })

  it("rings a test alarm 15 seconds from now, once", async () => {
    const before = Date.now()
    const at = await service.scheduleTestAlarm(alarm())
    expect(at.getTime() - before).toBeGreaterThanOrEqual(15_000)
    expect(at.getTime() - before).toBeLessThan(16_000)
    const input = phone.alarms.get("test-a1")
    expect(input?.timestamp).toBe(at.getTime())
    expect(input?.weekdays).toBeUndefined()
  })

  it("knows an alarm is ringing only while the phone says it's alerting", async () => {
    expect(await service.isNativeRinging("alarm-a1")).toBe(false)
    phone.ringing.current = { id: "alarm-a1", state: "alerting" }
    expect(await service.isNativeRinging("alarm-a1")).toBe(true)
    expect(await service.isNativeRinging("check-a1")).toBe(false)
  })

  it("reads native ids back", () => {
    expect(service.parseNativeId("check-abc-123")).toEqual({ kind: "check", alarmId: "abc-123", nativeId: "check-abc-123" })
    expect(service.parseNativeId("something-else")).toBeNull()
  })
})

describe("preview mode", () => {
  const library = { default: fakePhone() }

  function loadWith({ os, expoGo }: { os: "ios" | "android"; expoGo: boolean }) {
    jest.resetModules()
    // The tests above replace native-alarms with a pretend phone; here the real file decides.
    jest.dontMock("@/lib/native-alarms")
    jest.doMock("expo", () => ({ ...jest.requireActual("expo"), isRunningInExpoGo: () => expoGo }))
    jest.doMock("expo-constants", () => ({
      __esModule: true,
      default: { executionEnvironment: "storeClient" },
      ExecutionEnvironment: { Bare: "bare", Standalone: "standalone", StoreClient: "storeClient" },
    }))
    jest.doMock("react-native-alarm-scheduler", () => library)
    jest.doMock("expo-intent-launcher", () => ({ startActivityAsync: jest.fn(), ActivityAction: {} }))
    const reactNative = require("react-native")
    Object.defineProperty(reactNative.Platform, "OS", { get: () => os, configurable: true })
    return require("@/lib/alarm-service") as typeof import("@/lib/alarm-service")
  }

  beforeEach(() => jest.spyOn(console, "log").mockImplementation(() => {}))
  afterEach(() => jest.restoreAllMocks())

  it("is on in Expo Go on Android, and nothing is scheduled", async () => {
    const service = loadWith({ os: "android", expoGo: true })
    expect(service.IS_PREVIEW).toBe(true)
    expect(service.IN_EXPO_GO).toBe(true)
    await service.syncAlarms([alarm()])
    expect(library.default.scheduleAlarmAsync).not.toHaveBeenCalled()
  })

  it("is on for iPhone, even outside Expo Go", async () => {
    const service = loadWith({ os: "ios", expoGo: false })
    expect(service.IS_PREVIEW).toBe(true)
    await service.syncAlarms([alarm()])
    expect(await service.isNativeRinging("alarm-a1")).toBe(false)
    expect(await service.getLaunchAlarm()).toBeNull()
    expect(library.default.scheduleAlarmAsync).not.toHaveBeenCalled()
  })

  it("is off in the Android app", async () => {
    const service = loadWith({ os: "android", expoGo: false })
    expect(service.IS_PREVIEW).toBe(false)
    expect(service.IN_EXPO_GO).toBe(false)
    await service.syncAlarms([alarm()])
    expect(library.default.scheduleAlarmAsync).toHaveBeenCalledTimes(1)
  })
})
