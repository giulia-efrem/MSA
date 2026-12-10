import AsyncStorage from "@react-native-async-storage/async-storage"

import { migrateAlarm, type SavedAlarm } from "./migrations"
import type { Alarm, WakeRecord } from "./types"

// Everything is saved on the phone itself, so the app works without internet.

const ALARMS_KEY = "wake:alarms"
const RECORDS_KEY = "wake:records"

async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch (error) {
    console.warn(`Could not read ${key}`, error)
    return fallback
  }
}

async function write(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.warn(`Could not save ${key}`, error)
  }
}

// Alarms saved by an older version are brought up to date (see migrations.ts), and saved
// again if that changed anything.
export async function loadAlarms(): Promise<Alarm[]> {
  const saved = await read<SavedAlarm[]>(ALARMS_KEY, [])
  const alarms = saved.map(migrateAlarm)
  if (alarms.some((alarm, i) => alarm !== saved[i])) await write(ALARMS_KEY, alarms)
  return alarms
}
export const saveAlarms = (alarms: Alarm[]) => write(ALARMS_KEY, alarms)

export const loadRecords = () => read<WakeRecord[]>(RECORDS_KEY, [])
export const saveRecords = (records: WakeRecord[]) => write(RECORDS_KEY, records)
