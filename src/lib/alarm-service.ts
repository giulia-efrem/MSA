import AsyncStorage from "@react-native-async-storage/async-storage"
import * as IntentLauncher from "expo-intent-launcher"
import { Linking, PermissionsAndroid, Platform } from "react-native"
import type { AlarmPermissionResponse, AlarmScheduleInput } from "react-native-alarm-scheduler"

import { getNativeAlarms, IN_EXPO_GO, IS_PREVIEW } from "./native-alarms"
import { clearSession } from "./session"
import { taskInfo } from "./tasks"
import { nextRing } from "./time"
import type { Alarm } from "./types"
import { toIsoWeekdays } from "./weekdays"

/**
 * The ONLY file that talks to the phone's real alarm system.
 *
 * In the Android app it uses react-native-alarm-scheduler: real alarms that ring at the set
 * time even when the app is closed or the phone is locked, and that keep ringing until the
 * wake-up task is finished (there is no stop button, by design).
 *
 * In Expo Go and on iPhone (IS_PREVIEW) nothing rings on its own: open an alarm and tap
 * "Test wake-up" to try the whole flow.
 */
export { IN_EXPO_GO, IS_PREVIEW }

// ---------- Which native alarm is which ----------

// Each app alarm can have up to three native alarms, told apart by their id:
//   alarm-<id>  the alarm itself (repeating, or once)
//   check-<id>  the "Still up?" check, 5 minutes after the task
//   test-<id>   a test from the "Test wake-up" button, 1 minute from now
export type AlarmKind = "alarm" | "check" | "test"
export type NativeTarget = { kind: AlarmKind; alarmId: string; nativeId: string }

export const nativeIdFor = (kind: AlarmKind, alarmId: string) => `${kind}-${alarmId}`

export function parseNativeId(nativeId: string): NativeTarget | null {
  const match = /^(alarm|check|test)-(.+)$/.exec(nativeId)
  return match ? { kind: match[1] as AlarmKind, alarmId: match[2], nativeId } : null
}

// ---------- What gets scheduled ----------

const SOUND = "wakeup_chime" // assets/sounds/wakeup-chime.wav, copied into the app by plugins/with-alarm-sound.js
const SOUND_VERSION = 1 // bump to reschedule every alarm after changing how alarms are scheduled
export const CHECK_RING_MINUTES = 30 // an unanswered "Still up?" check stops ringing after this and counts as missed

export type ScheduleOptions = { vibrate?: boolean }

// The task the alarm will really use: a scan alarm without a code falls back to math.
function plannedTask(alarm: Alarm) {
  return taskInfo(alarm.task === "scan" && !alarm.scanCode ? "math" : alarm.task)
}

// Turns an app alarm into what the alarm library needs.
export function nativeAlarmInput(
  alarm: Alarm,
  kind: AlarmKind,
  { vibrate = true, at }: ScheduleOptions & { at?: Date } = {},
): AlarmScheduleInput {
  const repeating = kind === "alarm" && alarm.days.length > 0
  const when = at ?? nextRing(alarm)
  const isCheck = kind === "check"
  return {
    id: nativeIdFor(kind, alarm.id),
    hour: repeating ? alarm.hour : when.getHours(),
    minute: repeating ? alarm.minute : when.getMinutes(),
    title: isCheck ? "Still up?" : alarm.label || "Time to get up",
    // Repeating alarms ring on their days. Everything else rings once, at an exact moment.
    ...(repeating ? { weekdays: toIsoWeekdays(alarm.days) } : { timestamp: when.getTime() }),
    // Shared options go under "ios": Android reuses them (see the library's docs).
    ios: {
      // No stop button: the only way out opens the app, and only finishing the task ends it.
      alertActionMode: "openAppOnly",
      secondaryButtonTitle: isCheck ? "Answer" : "Start the task",
      stopIntentBehavior: isCheck ? "recordOnly" : "rescheduleImmediate",
      metadata: { appAlarmId: alarm.id, kind },
    },
    android: {
      alertBody: isCheck ? "One quick question to prove you’re up" : `Task: ${plannedTask(alarm).title}`,
      soundName: SOUND,
      vibrate,
      // 0 = ring until the app says the task is done. The check gives up after 30 minutes.
      maxRingDurationSeconds: isCheck ? CHECK_RING_MINUTES * 60 : 0,
    },
  }
}

// A short summary of everything that changes how an alarm is scheduled. If it's the same as
// last time, the alarm is left alone.
export function alarmFingerprint(alarm: Alarm, { vibrate = true }: ScheduleOptions = {}): string {
  return JSON.stringify([
    alarm.hour,
    alarm.minute,
    toIsoWeekdays(alarm.days),
    alarm.label,
    plannedTask(alarm).type,
    vibrate,
    SOUND_VERSION,
  ])
}

// ---------- Keeping the phone's alarms in step with the app ----------

// What we scheduled last time: app alarm id -> native id and fingerprint.
type ScheduledMap = Record<string, { nativeId: string; fingerprint: string }>
const SCHEDULED_KEY = "wake:native"

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

async function syncNative(alarms: Alarm[], options: ScheduleOptions): Promise<void> {
  const native = getNativeAlarms()
  if (!native) return

  const scheduled = await readJson<ScheduledMap>(SCHEDULED_KEY, {})
  const wanted = new Map(alarms.filter((a) => a.enabled).map((a) => [a.id, a]))
  const onPhone = new Set((await native.getScheduledAlarmsAsync()).map((a) => a.id))

  // 1. Cancel alarms that were deleted or switched off.
  for (const [alarmId, entry] of Object.entries(scheduled)) {
    if (wanted.has(alarmId)) continue
    await native.cancelAlarmAsync(entry.nativeId)
    delete scheduled[alarmId]
  }
  // ...and any leftover from an older install that the app no longer knows about.
  for (const nativeId of onPhone) {
    const target = parseNativeId(nativeId)
    if (target?.kind === "alarm" && !wanted.has(target.alarmId) && !scheduled[target.alarmId]) {
      await native.cancelAlarmAsync(nativeId)
    }
  }

  // 2. Schedule new and changed alarms. Unchanged ones are left alone.
  const { canScheduleExactAlarms } = await native.getPermissionsAsync()
  if (!canScheduleExactAlarms) {
    // Without the permission the alarm can't ring properly. The home screen shows how to fix
    // it, and the next sync (when the app comes back) schedules everything.
    console.warn("[alarms] exact alarms are not allowed, nothing scheduled yet")
  } else {
    for (const alarm of wanted.values()) {
      const fingerprint = alarmFingerprint(alarm, options)
      const nativeId = nativeIdFor("alarm", alarm.id)
      const entry = scheduled[alarm.id]
      if (entry?.fingerprint === fingerprint && onPhone.has(nativeId)) continue
      // Scheduling the same id again replaces the old one.
      await native.scheduleAlarmAsync(nativeAlarmInput(alarm, "alarm", options))
      scheduled[alarm.id] = { nativeId, fingerprint }
    }
  }

  await AsyncStorage.setItem(SCHEDULED_KEY, JSON.stringify(scheduled))
}

// Syncs run one after the other. If several are asked for while one is running, only the
// newest list is used afterwards.
let syncChain: Promise<void> = Promise.resolve()
let nextSync: { alarms: Alarm[]; options: ScheduleOptions } | null = null

// Called every time the list of alarms changes (and when the app comes back to the screen).
// Cheap to call often: it only touches alarms that changed.
export function syncAlarms(alarms: Alarm[], options: ScheduleOptions = {}): Promise<void> {
  if (IS_PREVIEW) {
    const upcoming = alarms
      .filter((alarm) => alarm.enabled)
      .map((alarm) => `${alarm.label || "Alarm"} at ${nextRing(alarm).toLocaleString()}`)
    console.log("[alarm-service] preview, would schedule:", upcoming)
    return Promise.resolve()
  }
  nextSync = { alarms, options }
  syncChain = syncChain
    .then(async () => {
      const job = nextSync
      nextSync = null
      if (job) await syncNative(job.alarms, job.options)
    })
    .catch((error) => console.warn("[alarms] could not sync alarms", error))
  return syncChain
}

// ---------- While an alarm rings ----------

// Is this native alarm ringing right now (loud, or quiet while the task is being done)?
export async function isNativeRinging(nativeId: string): Promise<boolean> {
  const native = getNativeAlarms()
  if (!native) return false
  try {
    const context = await native.getCurrentAlarmContextAsync()
    return context?.id === nativeId && (context.state === "alerting" || context.state === "held")
  } catch {
    return false
  }
}

// Quiets the ring for `seconds` while the person works on the task. Called again on every bit
// of progress. If they stop, the phone brings the full ring back by itself, even if the app is
// closed. Returns when the ring comes back, or null if nothing native is ringing.
export async function holdRing(nativeId: string, seconds: number): Promise<number | null> {
  const native = getNativeAlarms()
  if (!native) return null
  try {
    const result = await native.holdRingAsync(nativeId, { seconds, volume: 0, vibrate: false })
    return result.held ? (result.resumesAt ?? Date.now() + seconds * 1000) : null
  } catch (error) {
    console.warn("[alarms] could not hold the ring", error)
    return null
  }
}

// The task is done: this is the only thing that stops a native alarm.
export async function completeAlarm(nativeId: string): Promise<void> {
  const native = getNativeAlarms()
  if (!native) return
  try {
    await native.completeNativeAlarmAsync(nativeId)
  } catch (error) {
    console.warn("[alarms] could not complete the alarm", error)
  }
  await ringInterruptedAlarms(nativeId)
}

// How long an interrupted alarm is still worth bringing back. (A check that rang its full 30
// minutes is over; an alarm from hours ago is no use any more.)
const RESUME_ALARMS_FOR_MS = 2 * 60 * 60_000
const RESUME_AFTER_SECONDS = 2

// The phone rings one alarm at a time. If a second alarm starts while one is ringing (say a
// "Still up?" check while another alarm rings), it takes over, and finishing it stops all ringing,
// so the first alarm would be silently lost without its task. So after finishing one, any other
// alarm of ours that started ringing and was never finished rings again a moment later.
async function ringInterruptedAlarms(finishedId: string, now: number = Date.now()): Promise<void> {
  const native = getNativeAlarms()
  if (!native) return
  try {
    const occurrences = await native.getAlarmOccurrencesAsync()
    const interrupted = new Set<string>()
    for (const o of occurrences) {
      const target = parseNativeId(o.alarmId)
      if (o.phase !== "ringing" || o.alarmId === finishedId || !target) continue
      const limit = target.kind === "check" ? CHECK_RING_MINUTES * 60_000 : RESUME_ALARMS_FOR_MS
      if (now - o.scheduledFor > limit) continue
      interrupted.add(o.alarmId)
    }
    for (const alarmId of interrupted) {
      await native.scheduleNativeAlarmBackupAsync(alarmId, RESUME_AFTER_SECONDS)
    }
  } catch (error) {
    console.warn("[alarms] could not check for interrupted alarms", error)
  }
}

// Called when the wake-up task is finished (after completeAlarm): forgets the ringing session.
export async function stopRinging(alarmId: string): Promise<void> {
  if (IS_PREVIEW) {
    console.log("[alarm-service] preview, would stop ringing for", alarmId)
  }
  await clearSession()
}

// ---------- Opening the app from a ringing alarm ----------

// since: when it started ringing (null if unknown).
// tapped: the person pressed "Start the task" on Android's ringing screen, so the app can open
// the task straight away instead of asking again.
export type LaunchTarget = NativeTarget & { since: number | null; tapped: boolean }

// Which alarm (if any) the app should show right now: the one that just opened the app, or
// one that is still ringing. Checked on every launch and every return to the foreground.
export async function getLaunchAlarm(): Promise<LaunchTarget | null> {
  const native = getNativeAlarms()
  if (!native) return null
  try {
    const handoff = await native.getPendingNativeAlarmHandoffAsync()
    const context = handoff ? null : await native.getCurrentAlarmContextAsync()
    const ringing = context && (context.state === "alerting" || context.state === "held")
    const nativeId = handoff?.alarmId ?? (ringing ? context.id : undefined)
    if (!nativeId) return null
    const target = parseNativeId(nativeId)
    if (!target) {
      // Not one of ours (never expected): clear it so it can't keep redirecting.
      await native.clearPendingNativeAlarmHandoffAsync()
      return null
    }
    // A handoff written when the alarm started ringing tells us when that was. Otherwise the
    // ringing occurrence knows when it was due.
    let since = handoff?.trigger ? handoff.timestamp : null
    if (since === null) {
      const occurrences = await native.getAlarmOccurrencesAsync(nativeId)
      since = occurrences.find((o) => o.phase === "ringing")?.scheduledFor ?? null
    }
    return { ...target, since, tapped: Boolean(handoff && !handoff.trigger) }
  } catch (error) {
    console.warn("[alarms] could not read the launch alarm", error)
    return null
  }
}

// After the app has opened the right screen.
export async function clearLaunchHandoff(): Promise<void> {
  await getNativeAlarms()?.clearPendingNativeAlarmHandoffAsync()
}

// ---------- The "Still up?" check ----------

// Checks waiting for an answer: app alarm id -> the wake-up it belongs to and when it rings.
type PendingChecks = Record<string, { finishedAt: string; at: number }>
const CHECKS_KEY = "wake:checks"

// Schedules the "are you still up?" check a few minutes after the task.
// `finishedAt` is the wake-up record the answer is saved to.
export async function scheduleWakeCheck(alarm: Alarm, minutes = 5, finishedAt?: string): Promise<Date> {
  const at = new Date(Date.now() + minutes * 60_000)
  const native = getNativeAlarms()
  if (!native) {
    console.log("[alarm-service] preview, would ring a wake-up check at", at.toLocaleTimeString())
    return at
  }
  try {
    await native.scheduleAlarmAsync(nativeAlarmInput(alarm, "check", { at }))
    if (finishedAt) {
      const pending = await readJson<PendingChecks>(CHECKS_KEY, {})
      pending[alarm.id] = { finishedAt, at: at.getTime() } // a newer check replaces an older one
      await AsyncStorage.setItem(CHECKS_KEY, JSON.stringify(pending))
    }
  } catch (error) {
    console.warn("[alarms] could not schedule the wake-up check", error)
  }
  return at
}

// The check for this alarm, if it's still waiting for an answer (and not too late).
export async function getPendingWakeCheck(
  alarmId: string,
  now: number = Date.now(),
): Promise<{ finishedAt: string; at: number } | null> {
  const check = (await readJson<PendingChecks>(CHECKS_KEY, {}))[alarmId]
  if (!check || now > check.at + CHECK_RING_MINUTES * 60_000) return null
  return check
}

// The check was answered: forget it and stop its ring. Returns the wake-up it belongs to.
export async function resolveWakeCheck(alarmId: string): Promise<string | null> {
  const pending = await readJson<PendingChecks>(CHECKS_KEY, {})
  const check = pending[alarmId]
  delete pending[alarmId]
  await AsyncStorage.setItem(CHECKS_KEY, JSON.stringify(pending))
  await completeAlarm(nativeIdFor("check", alarmId))
  return check?.finishedAt ?? null
}

// Checks nobody answered within 30 minutes of ringing count as missed. Returns their wake-ups.
export async function takeMissedWakeChecks(now: number = Date.now()): Promise<string[]> {
  const pending = await readJson<PendingChecks>(CHECKS_KEY, {})
  const missed: string[] = []
  for (const [alarmId, check] of Object.entries(pending)) {
    if (now <= check.at + CHECK_RING_MINUTES * 60_000) continue
    missed.push(check.finishedAt)
    delete pending[alarmId]
    await completeAlarm(nativeIdFor("check", alarmId)) // make sure it can't ring or reopen later
  }
  if (missed.length > 0) await AsyncStorage.setItem(CHECKS_KEY, JSON.stringify(pending))
  return missed
}

// ---------- Testing ----------

// "Test wake-up" in the Android app: a real one-off alarm, 1 minute from now.
export async function scheduleTestAlarm(alarm: Alarm, seconds = 60): Promise<Date> {
  const at = new Date(Date.now() + seconds * 1000)
  const native = getNativeAlarms()
  if (native) await native.scheduleAlarmAsync(nativeAlarmInput(alarm, "test", { at }))
  return at
}

// ---------- Permissions and settings ----------

export type PermissionProblem = "exactAlarm" | "notifications" | "fullScreen"

// What's missing for alarms to ring properly. Empty when all is well (and in preview mode).
export function permissionProblems(state: AlarmPermissionResponse | null): PermissionProblem[] {
  if (!state) return []
  const problems: PermissionProblem[] = []
  if (!state.canScheduleExactAlarms) problems.push("exactAlarm")
  if (state.canPostNotifications === false) problems.push("notifications")
  if (state.canUseFullScreenIntent === false) problems.push("fullScreen")
  return problems
}

export async function getAlarmPermissionState(): Promise<AlarmPermissionResponse | null> {
  const native = getNativeAlarms()
  if (!native) return null
  try {
    return await native.getPermissionsAsync()
  } catch {
    return null
  }
}

// Asks for everything an alarm needs: exact alarms (opens Android settings only if needed)
// and, on Android 13 and newer, notifications.
export async function requestAlarmPermissions(): Promise<AlarmPermissionResponse | null> {
  const native = getNativeAlarms()
  if (!native) return null
  try {
    await native.requestPermissionsAsync()
    if (Platform.OS === "android" && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
    }
  } catch (error) {
    console.warn("[alarms] could not ask for permissions", error)
  }
  return getAlarmPermissionState()
}

// Opens the Android settings page that fixes one problem.
export async function openPermissionSettings(problem: PermissionProblem): Promise<void> {
  const native = getNativeAlarms()
  try {
    if (problem === "exactAlarm" && native) {
      await native.openAlarmSettingsAsync()
      return
    }
    if (problem === "fullScreen" && native && (await native.openFullScreenIntentSettingsAsync())) {
      return
    }
  } catch {
    // fall through to the app's own settings page
  }
  await Linking.openSettings()
}

// Some brands save battery by delaying or killing alarms. This opens the list where the app
// can be allowed to run without restrictions.
export async function openBatterySettings(): Promise<void> {
  try {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
  } catch {
    await Linking.openSettings()
  }
}
