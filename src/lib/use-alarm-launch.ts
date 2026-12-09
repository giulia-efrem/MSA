import { router, usePathname, useRootNavigationState } from "expo-router"
import { useEffect, useRef } from "react"
import { AppState } from "react-native"

import { clearLaunchHandoff, getLaunchAlarm, IS_PREVIEW, type LaunchTarget } from "./alarm-service"
import { requestStartTask, saveSession, sessionFor } from "./session"

// When a real alarm rings, Android shows its ringing screen, and its button opens this app.
// This hook then opens the right screen: the task for an alarm, "Still up?" for a check.
// It runs on every launch and every time the app comes back to the screen, because a
// cold start from the lock screen happens before any JavaScript is running.

function pathFor(target: LaunchTarget): string {
  return target.kind === "check" ? `/check/${target.alarmId}` : `/ring/${target.alarmId}`
}

async function openRingingAlarm(currentPath: () => string): Promise<void> {
  const target = await getLaunchAlarm()
  if (!target) return
  // Remember when it started ringing, so the time to get up is measured from then.
  // If "Start the task" was pressed on the ringing screen, the task opens straight away.
  if (target.kind !== "check") {
    const session = await sessionFor(target, target.since)
    if (target.tapped && session.phase !== "task") {
      await saveSession({ ...session, phase: "task" })
      requestStartTask(target.nativeId) // in case the app's ringing screen is already open
    }
  }
  if (currentPath() !== pathFor(target)) {
    if (target.kind === "check") {
      router.replace({ pathname: "/check/[id]", params: { id: target.alarmId } })
    } else {
      router.replace({
        pathname: "/ring/[id]",
        params: target.kind === "test" ? { id: target.alarmId, test: "1" } : { id: target.alarmId },
      })
    }
  }
  await clearLaunchHandoff()
}

// `enabled`: the screens are ready (fonts loaded), so navigating is safe.
export function useAlarmLaunch(enabled: boolean): void {
  const navigationReady = Boolean(useRootNavigationState()?.key)
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)
  useEffect(() => {
    pathnameRef.current = pathname
  }, [pathname])

  const active = enabled && navigationReady && !IS_PREVIEW

  useEffect(() => {
    if (!active) return
    let running = false
    const check = async () => {
      if (running) return
      running = true
      try {
        await openRingingAlarm(() => pathnameRef.current)
      } catch (error) {
        console.warn("[alarms] could not open the ringing alarm", error)
      } finally {
        running = false
      }
    }
    check()
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check()
    })
    return () => subscription.remove()
  }, [active])
}
