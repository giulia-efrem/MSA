import { Ionicons } from "@expo/vector-icons"
import { router, useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { BackHandler, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { Hills, SkyGradient, Stars } from "@/components/sky"
import { MathTask } from "@/components/tasks/math-task"
import { Button } from "@/components/ui"
import { colors, fonts, space } from "@/constants/theme"
import {
  completeAlarm,
  getPendingWakeCheck,
  holdRing,
  nativeIdFor,
  resolveWakeCheck,
} from "@/lib/alarm-service"
import { useAlarms } from "@/lib/alarms-context"

// "Still up?": the wake-up check that rings 5 minutes after the task.
// One easy sum proves you didn't go back to sleep.

type State = "loading" | "asking" | "passed" | "over"

const HOLD_SECONDS = 60 // the ring stays quiet this long while you answer

export default function WakeCheckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { setWakeCheck } = useAlarms()
  const nativeId = nativeIdFor("check", id)
  const [state, setState] = useState<State>("loading")

  // Is this check still waiting for an answer? If not (already answered, or more than
  // 30 minutes late), make sure it's quiet and say so.
  useEffect(() => {
    let cancelled = false
    getPendingWakeCheck(id).then(async (check) => {
      if (!check) {
        await completeAlarm(nativeId)
        if (!cancelled) setState("over")
        return
      }
      if (cancelled) return
      setState("asking")
      holdRing(nativeId, HOLD_SECONDS)
    })
    return () => {
      cancelled = true
    }
  }, [id, nativeId])

  // The back button can't skip the question.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => state === "asking")
    return () => subscription.remove()
  }, [state])

  async function answered() {
    const finishedAt = await resolveWakeCheck(id) // also stops the ring
    if (finishedAt) setWakeCheck(finishedAt, "passed")
    setState("passed")
  }

  function close() {
    if (router.canGoBack()) router.back()
    else router.replace("/")
  }

  return (
    <View style={styles.screen}>
      <SkyGradient variant="morning" />
      <Stars opacity={0.35} />
      <View style={styles.hills}>
        <Hills height={70} />
      </View>
      <View style={styles.ground} />

      <SafeAreaView style={styles.layout}>
        {state === "asking" ? (
          <>
            <View style={styles.header}>
              <Text style={styles.title} accessibilityRole="header">
                Still up?
              </Text>
              <Text style={styles.text}>One quick sum and you’re done.</Text>
            </View>
            <View style={styles.task}>
              <MathTask
                difficulty="easy"
                count={1}
                onActivity={() => holdRing(nativeId, HOLD_SECONDS)}
                onComplete={answered}
              />
            </View>
          </>
        ) : null}

        {state === "passed" ? (
          <View style={styles.result}>
            <Ionicons name="checkmark-circle" size={48} color={colors.leaf} />
            <Text style={styles.title} accessibilityRole="header">
              Still up. Nice.
            </Text>
            <Text style={styles.text}>That’s a real wake-up. Have a good day!</Text>
            <Button label="Start my day" onPress={close} style={styles.wide} />
          </View>
        ) : null}

        {state === "over" ? (
          <View style={styles.result}>
            <Ionicons name="time-outline" size={44} color={colors.mist} />
            <Text style={styles.title} accessibilityRole="header">
              This check is over
            </Text>
            <Text style={styles.text}>It was already answered, or nobody answered it in time.</Text>
            <Button label="Close" variant="secondary" onPress={close} style={styles.wide} />
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.night,
  },
  hills: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 239,
  },
  ground: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 240,
    backgroundColor: colors.night,
  },
  layout: {
    flex: 1,
    paddingHorizontal: space.lg,
  },
  header: {
    paddingTop: space.xl,
    gap: space.xs,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 34,
    color: colors.moon,
  },
  text: {
    fontSize: 17,
    lineHeight: 24,
    color: colors.moon,
  },
  task: {
    flex: 1,
    paddingTop: space.lg,
    paddingBottom: space.lg,
  },
  result: {
    flex: 1,
    justifyContent: "flex-end",
    gap: space.md,
    paddingBottom: space.xl,
  },
  wide: {
    alignSelf: "stretch",
  },
})
