import { Ionicons } from "@expo/vector-icons"
import * as Location from "expo-location"
import { router } from "expo-router"
import { useEffect, useRef, useState, type ComponentProps } from "react"
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { Hills, SkyGradient, Stars, Sun } from "@/components/sky"
import { Button } from "@/components/ui"
import { colors, fonts, radius, space } from "@/constants/theme"
import {
  getAlarmPermissionState,
  IS_PREVIEW,
  openBatterySettings,
  openPermissionSettings,
  permissionProblems,
  requestAlarmPermissions,
} from "@/lib/alarm-service"
import { lookUpCoordsAgain } from "@/lib/location"
import { useSettings } from "@/lib/settings"
import { TASKS } from "@/lib/tasks"

// The welcome screens, shown once on the first launch:
// 1. what the app does, 2. permissions, 3. a battery tip.

type IconName = ComponentProps<typeof Ionicons>["name"]
type Status = "unknown" | "allowed" | "missing"

const STEPS = 3

export default function OnboardingScreen() {
  const { updateSettings } = useSettings()
  const [step, setStep] = useState(0)

  function finish() {
    updateSettings({ onboarded: true })
    router.replace("/")
  }

  return (
    <View style={styles.screen}>
      <SkyGradient variant="dawn" />
      <Stars opacity={0.6} />
      <View style={styles.sun}>
        <Sun size={150} />
      </View>
      <View style={styles.hills}>
        <Hills height={60} />
      </View>
      <View style={styles.ground} />

      <SafeAreaView style={styles.layout}>
        <ScrollView contentContainerStyle={styles.content}>
          {step === 0 ? <Welcome /> : null}
          {step === 1 ? <Permissions /> : null}
          {step === 2 ? <BatteryTip /> : null}
        </ScrollView>

        <View style={styles.footer}>
          <View
            style={styles.dots}
            accessible
            accessibilityLabel={`Step ${step + 1} of ${STEPS}`}
          >
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
            ))}
          </View>
          {step < STEPS - 1 ? (
            <Button label="Next" onPress={() => setStep(step + 1)} style={styles.wide} />
          ) : (
            <Button label="Let’s go" onPress={finish} style={styles.wide} />
          )}
        </View>
      </SafeAreaView>
    </View>
  )
}

function Welcome() {
  return (
    <View style={styles.page}>
      <Text style={styles.title} accessibilityRole="header">
        Wake up for real
      </Text>
      <Text style={styles.text}>
        This alarm only stops when you’ve done a small task. That gets your brain going, so you
        don’t fall back asleep and miss your lecture.
      </Text>
      <View style={styles.card}>
        {TASKS.map((task) => (
          <View key={task.type} style={styles.taskRow}>
            <View style={[styles.taskIcon, { backgroundColor: `${task.color}24` }]}>
              <Ionicons name={task.icon} size={18} color={task.color} />
            </View>
            <Text style={styles.taskText}>
              <Text style={styles.taskTitle}>{task.title}</Text> · {task.description.toLowerCase()}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.text}>
        There’s no snooze: it keeps ringing until the task is done, and if you stop halfway, you start
        over. That’s the point.
      </Text>
    </View>
  )
}

function Permissions() {
  const [alarms, setAlarms] = useState<Status>("unknown")
  const [problem, setProblem] = useState<ReturnType<typeof permissionProblems>[number] | null>(null)
  const [location, setLocation] = useState<Status>("unknown")
  // Until the app has asked once, a missing permission isn't a problem yet: it just needs "Allow".
  const asked = useRef(false)

  // Read the current state, and again when coming back from Android's settings.
  useEffect(() => {
    const refresh = async () => {
      const state = await getAlarmPermissionState()
      if (state) {
        const problems = permissionProblems(state)
        setAlarms(problems.length === 0 ? "allowed" : asked.current ? "missing" : "unknown")
        setProblem(problems[0] ?? null)
      }
      const { granted } = await Location.getForegroundPermissionsAsync()
      setLocation(granted ? "allowed" : "unknown")
    }
    refresh()
    const subscription = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh()
    })
    return () => subscription.remove()
  }, [])

  async function allowAlarms() {
    if (alarms === "missing" && problem) {
      await openPermissionSettings(problem)
      return
    }
    asked.current = true
    const state = await requestAlarmPermissions()
    const problems = permissionProblems(state)
    setAlarms(problems.length === 0 ? "allowed" : "missing")
    setProblem(problems[0] ?? null)
  }

  async function allowLocation() {
    const { granted } = await Location.requestForegroundPermissionsAsync()
    if (granted) lookUpCoordsAgain()
    setLocation(granted ? "allowed" : "missing")
  }

  return (
    <View style={styles.page}>
      <Text style={styles.title} accessibilityRole="header">
        A few permissions
      </Text>

      <PermissionCard
        icon="alarm-outline"
        title="Alarms and notifications"
        text={
          IS_PREVIEW
            ? "Real alarms ring in the Android app. Here you can try everything with Test wake-up."
            : alarms === "missing"
              ? fixText(problem)
              : "So your alarm rings on time, on the lock screen, even when the app is closed."
        }
        status={IS_PREVIEW ? "unknown" : alarms}
        action={IS_PREVIEW ? null : alarms === "missing" ? "Open settings" : "Allow"}
        onPress={allowAlarms}
      />

      <PermissionCard
        icon="location-outline"
        title="Location (optional)"
        text={
          location === "missing"
            ? "No problem. Sunrise times are then a guess from your time zone, and there’s no weather. You can allow it later in the phone’s settings."
            : "Shows the real sunrise and your local weather. It stays on your phone and is only used to look up the weather."
        }
        status={location}
        action={location === "allowed" ? null : "Allow"}
        onPress={allowLocation}
      />
    </View>
  )
}

// What to do when a permission is still missing, in plain words.
function fixText(problem: ReturnType<typeof permissionProblems>[number] | null): string {
  switch (problem) {
    case "exactAlarm":
      return "Alarms aren’t allowed yet. Tap Open settings and switch on “Alarms & reminders”."
    case "notifications":
      return "Notifications are off. Tap Open settings, then Notifications, and switch them on."
    case "fullScreen":
      return "The alarm can’t show on the lock screen yet. Tap Open settings and allow full screen notifications."
    default:
      return "Something is still missing. Tap Open settings to check."
  }
}

type CardProps = {
  icon: IconName
  title: string
  text: string
  status: Status
  action: string | null
  onPress: () => void
}

function PermissionCard({ icon, title, text, status, action, onPress }: CardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Ionicons name={icon} size={22} color={colors.dawn} />
        <Text style={styles.cardTitle}>{title}</Text>
        {status === "allowed" ? (
          <Ionicons name="checkmark-circle" size={22} color={colors.leaf} accessibilityLabel="Allowed" />
        ) : null}
        {status === "missing" ? (
          <Ionicons name="alert-circle" size={22} color={colors.rose} accessibilityLabel="Not allowed" />
        ) : null}
      </View>
      <Text style={styles.cardText}>{text}</Text>
      {action ? (
        <Button
          label={action}
          variant={status === "missing" ? "primary" : "secondary"}
          onPress={onPress}
        />
      ) : null}
    </View>
  )
}

function BatteryTip() {
  return (
    <View style={styles.page}>
      <Text style={styles.title} accessibilityRole="header">
        One last tip
      </Text>
      <Text style={styles.text}>
        Some phones (Samsung, Xiaomi, Oppo, Huawei and others) stop apps in the background to save
        battery, and that can delay alarms.
      </Text>
      <Text style={styles.text}>
        {IS_PREVIEW ? "When you use the Android app, let it" : "To be safe, let Wake-Up Alarm"} run
        without battery limits: open the battery settings, find Wake-Up Alarm and choose “Don’t
        optimize” or “Unrestricted”.
      </Text>
      {IS_PREVIEW ? null : (
        <Button
          label="Open battery settings"
          icon="battery-charging-outline"
          variant="secondary"
          onPress={openBatterySettings}
        />
      )}
      <Text style={styles.hint}>You can find this again in Settings.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.night,
  },
  sun: {
    position: "absolute",
    alignSelf: "center",
    bottom: 120,
    opacity: 0.55,
  },
  hills: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 159,
  },
  ground: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 160,
    backgroundColor: colors.night,
  },
  layout: {
    flex: 1,
  },
  content: {
    padding: space.lg,
    paddingTop: space.xl,
  },
  page: {
    gap: space.md,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 32,
    color: colors.moon,
  },
  text: {
    fontSize: 17,
    lineHeight: 25,
    color: colors.moon,
  },
  hint: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.mist,
  },
  card: {
    backgroundColor: "rgba(16, 19, 43, 0.82)",
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.sm + 4,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  cardTitle: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.moon,
  },
  cardText: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.moon,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm + 4,
  },
  taskIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  taskText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    color: colors.moon,
  },
  taskTitle: {
    fontFamily: fonts.semibold,
  },
  footer: {
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
    gap: space.md,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: space.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.haze,
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.dawn,
  },
  wide: {
    alignSelf: "stretch",
  },
})
