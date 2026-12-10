// The welcome screens render, step through, and are marked as seen at the end.

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native"

const mockReplace = jest.fn()
const mockUpdateSettings = jest.fn()

jest.mock("expo-router", () => ({ router: { replace: (...args: unknown[]) => mockReplace(...args) } }))
jest.mock("expo-location", () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
}))
jest.mock("@/lib/settings", () => ({
  useSettings: () => ({ ready: true, settings: { onboarded: false }, updateSettings: mockUpdateSettings }),
}))
jest.mock("@/lib/alarm-service", () => ({
  IS_PREVIEW: true,
  getAlarmPermissionState: jest.fn(async () => null),
  permissionProblems: jest.fn(() => []),
  requestAlarmPermissions: jest.fn(),
  openPermissionSettings: jest.fn(),
  openBatterySettings: jest.fn(),
}))
// The sky drawings aren't what this test is about.
jest.mock("@/components/sky", () => ({
  SkyGradient: () => null,
  Stars: () => null,
  Sun: () => null,
  Hills: () => null,
}))

// eslint-disable-next-line import/first
import OnboardingScreen from "@/app/onboarding"

describe("onboarding", () => {
  beforeEach(() => {
    mockReplace.mockClear()
    mockUpdateSettings.mockClear()
  })

  it("explains the app, then permissions, then the battery tip", async () => {
    await render(<OnboardingScreen />)

    expect(screen.getByText("Wake up for real")).toBeTruthy()
    expect(screen.getByText(/no snooze/)).toBeTruthy()
    // The four tasks, with Colors instead of the old Scan task.
    for (const task of ["Math", "Memory", "Shake", "Colors"]) expect(screen.getByText(task)).toBeTruthy()
    expect(screen.queryByText(/Scan|QR/)).toBeNull()
    expect(screen.getByLabelText("Step 1 of 3")).toBeTruthy()

    await fireEvent.press(screen.getByText("Next"))
    expect(screen.getByText("A few permissions")).toBeTruthy()
    expect(screen.getByText("Alarms and notifications")).toBeTruthy()
    expect(screen.getByText("Location (optional)")).toBeTruthy()
    // In the preview there's nothing to allow for alarms.
    expect(screen.getByText(/Real alarms ring in the Android app/)).toBeTruthy()

    await fireEvent.press(screen.getByText("Next"))
    expect(screen.getByText("One last tip")).toBeTruthy()
    expect(screen.getByLabelText("Step 3 of 3")).toBeTruthy()

    await fireEvent.press(screen.getByText("Let’s go"))
    expect(mockUpdateSettings).toHaveBeenCalledWith({ onboarded: true })
    expect(mockReplace).toHaveBeenCalledWith("/")
  })

  it("asks for location only when tapped, and shows it's allowed", async () => {
    const Location = jest.requireMock("expo-location")
    await render(<OnboardingScreen />)
    await fireEvent.press(screen.getByText("Next"))
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByText("Allow"))
    await waitFor(() => expect(screen.getByLabelText("Allowed")).toBeTruthy())
    expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1)
  })
})
