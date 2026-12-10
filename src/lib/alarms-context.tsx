import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { AppState } from "react-native"

import { syncAlarms, takeMissedWakeChecks } from "./alarm-service"
import { syncWakeUps, warmUpServer } from "./api"
import { useSettings } from "./settings"
import { loadAlarms, loadRecords, saveAlarms, saveRecords } from "./storage"
import type { Alarm, WakeCheckResult, WakeRecord } from "./types"

// Holds the alarms and wake-up history so every screen can read and change them.

type AlarmsContextValue = {
  ready: boolean
  alarms: Alarm[]
  records: WakeRecord[]
  saveAlarm: (alarm: Alarm) => void
  deleteAlarm: (id: string) => void
  setEnabled: (id: string, enabled: boolean) => void
  addRecord: (record: WakeRecord) => void
  gradeSleep: (finishedAt: string, grade: number) => void
  setWakeCheck: (finishedAt: string, result: WakeCheckResult) => void
}

const AlarmsContext = createContext<AlarmsContextValue | null>(null)

const byTime = (a: Alarm, b: Alarm) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)

export function newAlarmId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

export function AlarmsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [alarms, setAlarms] = useState<Alarm[]>([])
  const [records, setRecords] = useState<WakeRecord[]>([])
  const { settings } = useSettings()
  const vibrate = settings.vibration

  // Load saved data once when the app starts.
  useEffect(() => {
    Promise.all([loadAlarms(), loadRecords()]).then(([savedAlarms, savedRecords]) => {
      setAlarms(savedAlarms)
      setRecords(savedRecords)
      setReady(true)
    })
  }, [])

  // Whenever alarms change: save them and tell the phone's alarm system.
  // (Changing vibration in Settings reschedules them too, because it's part of each alarm.)
  useEffect(() => {
    if (!ready) return
    saveAlarms(alarms)
    syncAlarms(alarms, { vibrate })
  }, [alarms, ready, vibrate])

  // "Still up?" checks nobody answered within 30 minutes count as missed.
  useEffect(() => {
    if (!ready) return
    const markMissed = () =>
      takeMissedWakeChecks().then((missed) => {
        if (missed.length === 0) return
        setRecords((current) =>
          current.map((r) => (missed.includes(r.finishedAt) ? { ...r, wakeCheck: "missed" } : r)),
        )
      })
    markMissed()
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") markMissed()
    })
    return () => subscription.remove()
  }, [ready])

  // Whenever wake-ups change: save them on the phone, then send them to the server.
  useEffect(() => {
    if (!ready) return
    saveRecords(records)
    syncWakeUps(records, alarms)
  }, [records, alarms, ready])

  // When the app opens: wake the online server up, so it's ready when it's needed.
  useEffect(() => {
    if (ready) warmUpServer()
  }, [ready])

  // When the app comes back to the screen: wake the server again and send anything
  // that couldn't be sent before (for example while offline).
  useEffect(() => {
    if (!ready) return
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return
      warmUpServer()
      syncWakeUps(records, alarms)
      // Also re-check the phone's alarms: for example after a permission was just allowed.
      syncAlarms(alarms, { vibrate })
    })
    return () => subscription.remove()
  }, [records, alarms, ready, vibrate])

  const value: AlarmsContextValue = {
    ready,
    alarms,
    records,
    saveAlarm: (alarm) =>
      setAlarms((current) => [...current.filter((a) => a.id !== alarm.id), alarm].sort(byTime)),
    deleteAlarm: (id) => setAlarms((current) => current.filter((a) => a.id !== id)),
    setEnabled: (id, enabled) =>
      setAlarms((current) => current.map((a) => (a.id === id ? { ...a, enabled } : a))),
    // Keep the last 200 wake-ups, which is plenty for streaks and averages.
    addRecord: (record) => setRecords((current) => [...current, record].slice(-200)),
    // Saves the 1 to 10 sleep grade you picked for one wake-up.
    gradeSleep: (finishedAt, grade) =>
      setRecords((current) =>
        current.map((r) => (r.finishedAt === finishedAt ? { ...r, sleep: grade } : r)),
      ),
    // Saves how the "Still up?" check went for one wake-up.
    setWakeCheck: (finishedAt, result) =>
      setRecords((current) =>
        current.map((r) => (r.finishedAt === finishedAt ? { ...r, wakeCheck: result } : r)),
      ),
  }

  return <AlarmsContext.Provider value={value}>{children}</AlarmsContext.Provider>
}

export function useAlarms(): AlarmsContextValue {
  const context = useContext(AlarmsContext)
  if (!context) throw new Error("useAlarms must be used inside AlarmsProvider")
  return context
}