import { useEffect, useRef, useState } from "react"

import {
  holdRing,
  isNativeRinging,
  IS_PREVIEW,
  nativeIdFor,
  type AlarmKind,
} from "./alarm-service"
import { saveSession, sessionFor, type RingSession } from "./session"
import { resolveTask, SWITCH_AFTER_MS } from "./task-fallback"
import { IDLE_SECONDS } from "./tasks"
import type { Alarm, TaskType } from "./types"

// Everything that happens while an alarm rings, apart from how it looks:
// which task to do, the "comes back if you stop" timer, and (in the Android app) keeping the
// phone's real alarm quiet while the person is busy with the task.

export type RingPhase = "ringing" | "task" | "done"

type Options = { alarm: Alarm | undefined; alarmId: string; kind: Extract<AlarmKind, "alarm" | "test"> }

export function useRing({ alarm, alarmId, kind }: Options) {
  const nativeId = nativeIdFor(kind, alarmId)
  const [session, setSession] = useState<RingSession | null>(null)
  const [phase, setPhase] = useState<RingPhase>("ringing")
  const [taskNote, setTaskNote] = useState<string | null>(null)
  // Is the phone's real alarm ringing? null while checking. In preview mode it never is.
  const [nativeActive, setNativeActive] = useState<boolean | null>(IS_PREVIEW ? false : null)
  const [holdUntil, setHoldUntil] = useState(0) // when the alarm comes back if the person stops
  const [now, setNow] = useState(() => Date.now())
  const holding = useRef<{ busy: boolean; again: boolean }>({ busy: false, again: false })
  // The same phase and deadline, readable from the timer below.
  const live = useRef<{ phase: RingPhase; holdUntil: number }>({ phase: "ringing", holdUntil: 0 })
  const hasAlarm = alarm !== undefined

  function changePhase(next: RingPhase) {
    live.current.phase = next
    setPhase(next)
  }

  function changeHoldUntil(next: number) {
    live.current.holdUntil = next
    setHoldUntil(next)
  }

  // Clock tick, once per second. If the person stopped for too long during the task, the alarm
  // comes back (the phone's real alarm does that by itself) and they have to start again.
  useEffect(() => {
    const timer = setInterval(() => {
      const t = Date.now()
      setNow(t)
      const { phase: current, holdUntil: deadline } = live.current
      if (current === "task" && deadline > 0 && t >= deadline) {
        changePhase("ringing")
        setSession((s) => (s ? { ...s, phase: "ringing", comebacks: s.comebacks + 1 } : s))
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
        ? { ...target, startedAt: Date.now(), phase: "ringing", task: null, comebacks: 0 }
        : await sessionFor(target)
      const task: TaskType = base.task ?? resolved.task
      const active = IS_PREVIEW ? false : await isNativeRinging(nativeId)
      if (cancelled) return
      setTaskNote(task === resolved.task ? resolved.note : null)
      setNativeActive(active)
      setSession({ ...base, task })
      // The app was closed in the middle of the task: go straight back to it.
      if (base.phase === "task") beginTask(task)
    })()
    return () => {
      cancelled = true
    }
    // Only runs once per alarm: the session, once set, stops it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAlarm, session])

  // Save the session on the phone whenever it changes (Android app only).
  useEffect(() => {
    if (session && !IS_PREVIEW && phase !== "done") saveSession(session)
  }, [session, phase])

  const task: TaskType = session?.task ?? "math"
  const idleLimit = IDLE_SECONDS[task]

  // Quiets the real alarm for idleLimit seconds. Renewed on every bit of progress; if a renewal
  // is already on its way, one more is sent right after it.
  async function renewHold(taskForHold: TaskType) {
    const seconds = IDLE_SECONDS[taskForHold]
    if (IS_PREVIEW) {
      changeHoldUntil(Date.now() + seconds * 1000)
      return
    }
    if (holding.current.busy) {
      holding.current.again = true
      return
    }
    holding.current.busy = true
    try {
      do {
        holding.current.again = false
        const resumesAt = await holdRing(nativeId, seconds)
        // Ignore late answers once the person has stopped or finished.
        if (live.current.phase !== "task") break
        if (resumesAt) {
          setNativeActive(true)
          changeHoldUntil(resumesAt)
        } else {
          // Nothing native is ringing (for example it was opened by hand): time it in the app.
          setNativeActive(false)
          changeHoldUntil(Date.now() + seconds * 1000)
        }
      } while (holding.current.again)
    } finally {
      holding.current.busy = false
    }
  }

  function beginTask(taskToDo: TaskType) {
    changeHoldUntil(Date.now() + IDLE_SECONDS[taskToDo] * 1000) // starts the countdown right away
    changePhase("task")
    setSession((current) => (current ? { ...current, phase: "task" } : current))
    renewHold(taskToDo)
  }

  // After 10 minutes of ringing, the person may switch to math (see task-fallback.ts).
  function switchToMath() {
    setTaskNote(null)
    setSession((current) => (current ? { ...current, task: "math" } : current))
    if (phase === "task") renewHold("math")
  }

  const startedAt = session?.startedAt ?? now
  const remaining = Math.max(0, Math.ceil((holdUntil - now) / 1000))

  return {
    loaded: session !== null,
    nativeId,
    task,
    taskNote,
    phase,
    setPhase: changePhase,
    // Ringing: either it hasn't started yet, or it came back. The app vibrates itself only as a
    // backup, when the phone's real alarm isn't ringing (never both at once).
    ringing: phase === "ringing",
    vibrateInApp: phase === "ringing" && nativeActive === false,
    cameBack: phase === "ringing" && (session?.comebacks ?? 0) > 0,
    comebacks: session?.comebacks ?? 0,
    startedAt,
    idleLimit,
    remaining,
    canSwitchToMath: task !== "math" && now - startedAt >= SWITCH_AFTER_MS,
    startTask: () => beginTask(task),
    markActivity: () => {
      if (phase === "task") renewHold(task)
    },
    switchToMath,
  }
}
