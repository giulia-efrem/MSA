import AsyncStorage from "@react-native-async-storage/async-storage"
import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

import { migrateSettings } from "./migrations"
import type { Settings } from "./types"

// Your preferences (Settings screen), saved on the phone so they survive restarts.

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  defaultTask: "math",
  defaultDifficulty: "medium",
  vibration: true,
}

const KEY = "wake:settings"

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    if (!raw) return DEFAULT_SETTINGS
    // Spread over the defaults, so settings added in a later version get a sensible value.
    const saved = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
    const settings = migrateSettings(saved)
    // An older version saved a task that no longer exists: save the new one. (If saving fails,
    // the same fix simply runs again next time.)
    if (settings.defaultTask !== saved.defaultTask) {
      await AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => {})
    }
    return settings
  } catch {
    return DEFAULT_SETTINGS
  }
}

type SettingsContextValue = {
  ready: boolean
  settings: Settings
  updateSettings: (changes: Partial<Settings>) => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)

  useEffect(() => {
    loadSettings().then((saved) => {
      setSettings(saved)
      setReady(true)
    })
  }, [])

  function updateSettings(changes: Partial<Settings>) {
    setSettings((current) => {
      const next = { ...current, ...changes }
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch((error) =>
        console.warn("Could not save the settings", error),
      )
      return next
    })
  }

  return (
    <SettingsContext.Provider value={{ ready, settings, updateSettings }}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext)
  if (!context) throw new Error("useSettings must be used inside SettingsProvider")
  return context
}
