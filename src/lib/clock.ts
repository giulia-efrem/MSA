import { getCalendars } from "expo-localization"

// Does the phone show 24-hour time (17:30) or 12-hour time (5:30 PM)? It follows the phone's
// own setting. Read every time it's needed, because on Android it can change while the app is
// open. If the phone doesn't say, 24-hour time is used.
export function uses24HourClock(): boolean {
  try {
    return getCalendars()[0]?.uses24hourClock !== false
  } catch {
    return true
  }
}
