import { useEffect, useRef, useState } from "react"

import { isNativeRinging, IS_PREVIEW, nativeIdFor, type AlarmKind } from "./alarm-service"
import {
  onStartTaskRequest,
  saveSession,
  sessionFor,
  takeStartTaskRequest,
  type RingSession,
} from "./session"
import { resolveTask, SWITCH_AFTER_MS } from "./task-fallback"
import { IDLE_SECONDS } from "./tasks"
import type { Alarm, TaskType } from "./types"

// Everything that happens while an alarm rings, apart from how it looks: which task to do and
// the "start over if you stop" timer. The phone's real alarm (in the Android app) keeps ringing
// at full volume and vibrating the whole time, also during the task, until the task is finished.

export type RingPhase = "ringing" | "task" | "done"

type Options = { alarm: Alarm | undefined; alarmId: string; kind: Extract<AlarmKind, "alarm" | "test"> }

export function useRing({ alarm, alarmId, kind }: Options) {
  const nativeId = nativeIdFor(kind, alarmId)
  const [session, setSession] = useState<RingSession | null>(null)
  const [phase, setPhase] = useState<RingPhase>("ringing")
  const [taskNote, setTaskNote] = useState<string | null>(null)
  // Is the phone's real alarm ringing? null while checking. In preview mode it never is.
  const [nativeActive, setNativeActive] = useState<boolean | null>(IS_PREVIEW ? false : null)
  const [startOverAt, setStartOverAt] = useState(0) // when the task starts over if the person stops
  const [now, setNow] = useState(() => Date.now())
  // The same phase and deadline, and the task once it's known, readable from the timer and the
  // listener below.
  const live = useRef<{ phase: RingPhase; startOverAt: number; task: TaskType | null }>({
    phase: "ringing",
    startOverAt: 0,
    task: null,
  })
  const hasAlarm = alarm !== undefined

  function changePhase(next: RingPhase) {
    live.current.phase = next
    setPhase(next)
  }

  function changeStartOverAt(next: number) {
    live.current.startOverAt = next
    setStartOverAt(next)
  }

  // Clock tick, once per second. If the person stopped for too long during the task, they go
  // back to the ringing screen and have to start the task over.
  useEffect(() => {
    const timer = setInterval(() => {
      const t = Date.now()
      setNow(t)
      const { phase: current, startOverAt: deadline } = live.current
      if (current === "task" && deadline > 0 && t >= deadline) {
        changePhase("ringing")
        setSession((s) => (s ? { ...s, phase: "ringing", restarts: s.restarts + 1 } : s))
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Load (or start) the session as soon as the alarm is known.
  useEffect(() => {
    if (!alarm || session) return
    let cancelled = false
    ;(async () => {
      const resolved = await resolveTask(alarm)
      const target = { nativeId, alarmId, kind }
      const base: RingSession = IS_PREVIEW
        ? { ...target, startedAt: Date.now(), phase: "ringing", task: null, restarts: 0 }
        : await sessionFor(target)
      const task: TaskType = base.task ?? resolved.task
      const active = IS_PREVIEW ? false : await isNativeRinging(nativeId)
      if (cancelled) return
      setTaskNote(task === resolved.task ? resolved.note : null)
      setNativeActive(active)
      live.current.task = task
      setSession({ ...base, task })
      // The app was closed in the middle of the task, or "Start the task" was pressed on the lock
      // screen: go straight to the task.
      const startRequested = takeStartTaskRequest(nativeId)
      if (base.phase === "task" || startRequested) beginTask(task)
    })()
    return () => {
      cancelled = true
    }
    // Only runs once per alarm: the session, once set, stops it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAlarm, session])

  // "Start the task" was pressed on Android's ringing screen while this screen was already open.
  useEffect(
    () =>
      onStartTaskRequest((id) => {
        const { phase: current, task: loadedTask } = live.current
        if (id === nativeId && current === "ringing" && loadedTask) {
          takeStartTaskRequest(id)
          beginTask(loadedTask)
        }
      }),
    // beginTask only uses refs and state setters, so the first one is as good as any.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nativeId],
  )

  // Save the session on the phone whenever it changes (Android app only).
  useEffect(() => {
    if (session && !IS_PREVIEW && phase !== "done") saveSession(session)
  }, [session, phase])

  const task: TaskType = session?.task ?? "math"
  const idleLimit = IDLE_SECONDS[task]

  // Gives the person the task's IDLE_SECONDS again. Called when the task starts and on every bit
  // of progress.
  function keepGoing(taskType: TaskType) {
    changeStartOverAt(Date.now() + IDLE_SECONDS[taskType] * 1000)
  }

  function beginTask(taskToDo: TaskType) {
    keepGoing(taskToDo)
    changePhase("task")
    setSession((current) => (current ? { ...current, phase: "task" } : current))
  }

  // After 10 minutes of ringing, the person may switch to math (see task-fallback.ts).
  function switchToMath() {
    setTaskNote(null)
    live.current.task = "math"
    setSession((current) => (current ? { ...current, task: "math" } : current))
    if (phase === "task") keepGoing("math")
  }

  const startedAt = session?.startedAt ?? now
  const remaining = Math.min(idleLimit, Math.max(0, Math.ceil((startOverAt - now) / 1000)))

  return {
    loaded: session !== null,
    nativeId,
    task,
    taskNote,
    phase,
    setPhase: changePhase,
    // Ringing: either the task hasn't started yet, or the person stopped and starts over.
    ringing: phase === "ringing",
    // The app vibrates by itself only when the phone's real alarm isn't ringing (Expo Go, or a
    // backup), so never twice. Like the real alarm, it keeps going during the task.
    vibrateInApp: phase !== "done" && nativeActive === false,
    startedOver: phase === "ringing" && (session?.restarts ?? 0) > 0,
    restarts: session?.restarts ?? 0,
    startedAt,
    idleLimit,
    remaining,
    canSwitchToMath: task !== "math" && now - startedAt >= SWITCH_AFTER_MS,
    startTask: () => beginTask(task),
    markActivity: () => {
      if (phase === "task") keepGoing(task)
    },
    switchToMath,
  }
}
