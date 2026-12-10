// Nobody may be trapped by an alarm: a task that can't work on this phone right now becomes math.

import { resolveTask } from "@/lib/task-fallback"

jest.mock("expo-camera", () => ({ Camera: { getCameraPermissionsAsync: jest.fn() } }))
jest.mock("expo-sensors", () => ({ Accelerometer: { isAvailableAsync: jest.fn() } }))

const mockCamera = jest.requireMock("expo-camera").Camera
const mockAccelerometer = jest.requireMock("expo-sensors").Accelerometer

beforeEach(() => {
  mockCamera.getCameraPermissionsAsync.mockResolvedValue({ granted: true })
  mockAccelerometer.isAvailableAsync.mockResolvedValue(true)
})

describe("resolveTask", () => {
  it("keeps math and memory as they are", async () => {
    expect(await resolveTask({ task: "math" })).toEqual({ task: "math", note: null })
    expect(await resolveTask({ task: "memory" })).toEqual({ task: "memory", note: null })
  })

  it("keeps scan when a code is saved and the camera is allowed", async () => {
    expect(await resolveTask({ task: "scan", scanCode: "kitchen" })).toEqual({ task: "scan", note: null })
  })

  it("switches scan to math when no code is saved", async () => {
    const result = await resolveTask({ task: "scan" })
    expect(result.task).toBe("math")
    expect(result.note).toMatch(/No code/)
  })

  it("switches scan to math when the camera isn't allowed", async () => {
    mockCamera.getCameraPermissionsAsync.mockResolvedValue({ granted: false })
    const result = await resolveTask({ task: "scan", scanCode: "kitchen" })
    expect(result.task).toBe("math")
    expect(result.note).toMatch(/camera isn’t allowed/)
  })

  it("switches scan to math when the camera can't be asked at all", async () => {
    mockCamera.getCameraPermissionsAsync.mockRejectedValue(new Error("no camera"))
    expect((await resolveTask({ task: "scan", scanCode: "kitchen" })).task).toBe("math")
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
