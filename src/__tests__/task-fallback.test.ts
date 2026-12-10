// Nobody may be trapped by an alarm: a task that can't work on this phone right now becomes math.

import { resolveTask } from "@/lib/task-fallback"

jest.mock("expo-sensors", () => ({ Accelerometer: { isAvailableAsync: jest.fn() } }))

const mockAccelerometer = jest.requireMock("expo-sensors").Accelerometer

beforeEach(() => {
  mockAccelerometer.isAvailableAsync.mockResolvedValue(true)
})

describe("resolveTask", () => {
  it("keeps math, memory and colors as they are (they work on every phone)", async () => {
    expect(await resolveTask({ task: "math" })).toEqual({ task: "math", note: null })
    expect(await resolveTask({ task: "memory" })).toEqual({ task: "memory", note: null })
    expect(await resolveTask({ task: "colors" })).toEqual({ task: "colors", note: null })
  })

  it("keeps shake when the phone has a motion sensor", async () => {
    expect(await resolveTask({ task: "shake" })).toEqual({ task: "shake", note: null })
  })

  it("switches shake to math without a motion sensor", async () => {
    mockAccelerometer.isAvailableAsync.mockResolvedValue(false)
    const result = await resolveTask({ task: "shake" })
    expect(result.task).toBe("math")
    expect(result.note).toMatch(/no motion sensor/)
  })

  it("switches shake to math when the sensor check fails", async () => {
    mockAccelerometer.isAvailableAsync.mockRejectedValue(new Error("sensor error"))
    expect((await resolveTask({ task: "shake" })).task).toBe("math")
  })
})
