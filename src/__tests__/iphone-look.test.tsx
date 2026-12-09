// On Android the app draws the iPhone's dialog, time wheel, switch and spinner itself
// (src/components/alert.tsx, time-wheel.tsx and controls.tsx). On the iPhone, they're its own.

import { act, fireEvent, render, screen } from "@testing-library/react-native"
import { Alert, Platform } from "react-native"

import { AlertHost, showAlert } from "@/components/alert"
import { Spinner, Toggle } from "@/components/controls"
import { TimeWheel } from "@/components/time-wheel"

afterEach(() => jest.restoreAllMocks())

describe("dialogs on Android", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "android")
  })

  it("shows the iPhone-style dialog, and its buttons work", async () => {
    const cancel = jest.fn()
    const remove = jest.fn()
    await render(<AlertHost />)
    await act(() =>
      showAlert("Delete this alarm?", "This can’t be undone.", [
        { text: "Cancel", style: "cancel", onPress: cancel },
        { text: "Delete alarm", style: "destructive", onPress: remove },
      ]),
    )
    expect(screen.getByText("Delete this alarm?")).toBeTruthy()
    expect(screen.getByText("This can’t be undone.")).toBeTruthy()

    await act(() => fireEvent.press(screen.getByText("Delete alarm")))
    expect(remove).toHaveBeenCalledTimes(1)
    expect(cancel).not.toHaveBeenCalled()
    expect(screen.queryByText("Delete this alarm?")).toBeNull()
  })

  it("has an OK button when none is given, and shows the next dialog after it", async () => {
    await render(<AlertHost />)
    await act(() => {
      showAlert("Test alarm set", "Lock your phone now, it rings in 15 seconds.")
      showAlert("Second")
    })
    expect(screen.getByText("Test alarm set")).toBeTruthy()
    expect(screen.queryByText("Second")).toBeNull()

    await act(() => fireEvent.press(screen.getByText("OK")))
    expect(screen.getByText("Second")).toBeTruthy()
    await act(() => fireEvent.press(screen.getByText("OK")))
    expect(screen.queryByText("Second")).toBeNull()
  })
})

describe("dialogs on the iPhone", () => {
  it("uses the iPhone's own alert", () => {
    jest.replaceProperty(Platform, "OS", "ios")
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {})
    showAlert("Deleted", "The server no longer has any of your data.")
    expect(alert).toHaveBeenCalledWith("Deleted", "The server no longer has any of your data.", undefined)
  })
})

describe("switch and spinner on Android", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "android")
  })

  it("the switch turns on and off, and says whether it's on", async () => {
    const onValueChange = jest.fn()
    await render(<Toggle value={false} onValueChange={onValueChange} accessibilityLabel="Vibrate" />)
    const toggle = screen.getByRole("switch", { name: "Vibrate" })
    expect(toggle.props.accessibilityState).toEqual({ checked: false })
    await act(() => fireEvent.press(toggle))
    expect(onValueChange).toHaveBeenCalledWith(true)
  })

  it("the spinner tells screen readers it's loading", async () => {
    await render(<Spinner color="#fff" />)
    expect(screen.getByRole("progressbar", { name: "Loading" })).toBeTruthy()
  })
})

describe("the time wheel", () => {
  // Screen readers change each column one step at a time.
  const step = (label: string, actionName: "increment" | "decrement") =>
    act(() => fireEvent(screen.getByLabelText(label), "accessibilityAction", { nativeEvent: { actionName } }))

  it("changes hour, minute and AM/PM (12-hour)", async () => {
    const onChange = jest.fn()
    await render(<TimeWheel hour={7} minute={0} use24Hour={false} color="#fff" onChange={onChange} />)

    await step("Hour", "increment")
    expect(onChange).toHaveBeenLastCalledWith(8, 0)
    await step("Minute", "decrement") // minutes go round: 00 → 59
    expect(onChange).toHaveBeenLastCalledWith(7, 59)
    await step("AM or PM", "increment")
    expect(onChange).toHaveBeenLastCalledWith(19, 0)
  })

  it("has no AM/PM column with the 24-hour clock, and hours go round", async () => {
    const onChange = jest.fn()
    await render(<TimeWheel hour={23} minute={30} use24Hour color="#fff" onChange={onChange} />)
    expect(screen.queryByLabelText("AM or PM")).toBeNull()

    await step("Hour", "increment")
    expect(onChange).toHaveBeenLastCalledWith(0, 30)
  })
})
