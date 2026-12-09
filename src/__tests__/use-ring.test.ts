// use-ring.ts: what happens while an alarm rings. The phone's real alarm is never quieted during
// the task, stopping for longer than the task's IDLE_SECONDS means starting over, and "Start the
// task" on Android's ringing screen reaches a ringing screen that is already open.

import AsyncStorage from "@react-native-async-storage/async-storage"
import { act, renderHook, waitFor } from "@testing-library/react-native"

import { requestStartTask } from "@/lib/session"
import { IDLE_SECONDS } from "@/lib/tasks"
import type { Alarm } from "@/lib/types"
import { useRing } from "@/lib/use-ring"

// A pretend alarm library where "alarm-a1" is ringing. mockPreview = true is Expo Go.
let mockPreview = false
const mockPhone = {
  getCurrentAlarmContextAsync: jest.fn(async () => ({ id: "alarm-a1", state: "alerting" })),
  holdRingAsync: jest.fn(async () => ({ held: true })),
  completeNativeAlarmAsync: jest.fn(async () => {}),
}
jest.mock("@/lib/native-alarms", () => ({
  get IS_PREVIEW() {
    return mockPreview
  },
  get IN_EXPO_GO() {
    return mockPreview
  },
  getNativeAlarms: () => (mockPreview ? null : mockPhone),
}))
jest.mock("expo-intent-launcher", () => ({ startActivityAsync: jest.fn(), ActivityAction: {} }))

const alarm: Alarm = {
  id: "a1",
  hour: 7,
  minute: 0,
  label: "",
  days: [1, 2, 3, 4, 5],
  enabled: true,
  task: "math",
  difficulty: "medium",
  wakeCheck: true,
}

async function ringing() {
  const hook = await renderHook(() => useRing({ alarm, alarmId: "a1", kind: "alarm" }))
  await waitFor(() => expect(hook.result.current.loaded).toBe(true))
  return hook.result
}

const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms))

beforeEach(async () => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  mockPreview = false
  await AsyncStorage.clear()
})

afterEach(() => jest.useRealTimers())

describe("useRing in the Android app", () => {
  it("never quiets the phone's alarm while the task is being done", async () => {
    const ring = await ringing()
    await act(() => ring.current.startTask())
    await act(() => ring.current.markActivity())
    await wait(10_000)
    expect(ring.current.phase).toBe("task")
    expect(mockPhone.holdRingAsync).not.toHaveBeenCalled()
    expect(mockPhone.completeNativeAlarmAsync).not.toHaveBeenCalled()
    // The phone's own alarm rings and vibrates, so the app doesn't vibrate on top of it.
    expect(ring.current.vibrateInApp).toBe(false)
  })

  it("starts over when you stop for longer than the task's idle time", async () => {
    expect(IDLE_SECONDS.math).toBe(30)
    const ring = await ringing()
    await act(() => ring.current.startTask())
    expect(ring.current.remaining).toBe(30)
    expect(ring.current.startedOver).toBe(false)

    await wait(28_000)
    expect(ring.current.phase).toBe("task")
    expect(ring.current.remaining).toBeLessThanOrEqual(3)

    await wait(3_000)
    expect(ring.current.phase).toBe("ringing")
    expect(ring.current.startedOver).toBe(true)
    expect(ring.current.restarts).toBe(1)
  })

  it("gives the full time again on every bit of progress", async () => {
    const ring = await ringing()
    await act(() => ring.current.startTask())
    await wait(20_000)
    await act(() => ring.current.markActivity())
    expect(ring.current.remaining).toBe(30)

    await wait(28_000) // 48 s since the start, but only 28 s since the last progress
    expect(ring.current.phase).toBe("task")

    await wait(3_000)
    expect(ring.current.phase).toBe("ringing")
  })

  it("starts the task when it's started on the lock screen while this screen is open", async () => {
    const ring = await ringing()
    await act(() => requestStartTask("alarm-b2")) // another alarm: nothing happens
    expect(ring.current.phase).toBe("ringing")

    await act(() => requestStartTask("alarm-a1"))
    expect(ring.current.phase).toBe("task")
    expect(ring.current.remaining).toBe(30)
  })

  it("opens the task after a lock-screen start, even if the phone couldn't save it", async () => {
    // The app saves "the task has started", but the phone's storage fails, then the ringing
    // screen opens.
    const failingSave = jest.spyOn(AsyncStorage, "setItem").mockRejectedValue(new Error("disk I/O"))
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {})
    requestStartTask("alarm-a1")
    const ring = await ringing()
    await waitFor(() => expect(ring.current.phase).toBe("task"))
    failingSave.mockRestore()
    warn.mockRestore()
  })

  it("forgets a lock-screen start after a minute", async () => {
    requestStartTask("alarm-a1")
    await wait(61_000)
    const ring = await ringing()
    expect(ring.current.phase).toBe("ringing")
  })
})

describe("useRing in Expo Go (no real alarm)", () => {
  it("vibrates in the app from the first ring until the task is done", async () => {
    mockPreview = true
    const ring = await ringing()
    expect(ring.current.vibrateInApp).toBe(true)
    await act(() => ring.current.startTask())
    expect(ring.current.vibrateInApp).toBe(true)
    await act(() => ring.current.setPhase("done"))
    expect(ring.current.vibrateInApp).toBe(false)
  })
})
