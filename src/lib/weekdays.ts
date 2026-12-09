import type { AlarmWeekday } from "react-native-alarm-scheduler"

// Two ways of numbering the days of the week meet here:
//
//   the app (JavaScript's Date.getDay()):  0 = Sunday, 1 = Monday ... 6 = Saturday
//   the alarm library (ISO 8601):          1 = Monday ... 6 = Saturday, 7 = Sunday
//
// Monday to Saturday have the same number in both. Only Sunday differs (0 vs 7).

// App days -> library weekdays, sorted and without repeats. [0, 1, 5] -> [1, 5, 7]
export function toIsoWeekdays(days: number[]): AlarmWeekday[] {
  const iso = new Set<AlarmWeekday>()
  for (const day of days) {
    if (!Number.isInteger(day) || day < 0 || day > 6) continue // ignore anything that isn't a day
    iso.add((day === 0 ? 7 : day) as AlarmWeekday)
  }
  return [...iso].sort((a, b) => a - b)
}

// Library weekday -> app day. 7 -> 0, 1 -> 1
export function fromIsoWeekday(weekday: AlarmWeekday): number {
  return weekday === 7 ? 0 : weekday
}
