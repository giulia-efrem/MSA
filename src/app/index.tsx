import { Ionicons } from "@expo/vector-icons"
import { Redirect, router, useIsFocused } from "expo-router"
import { Fragment, useEffect, useState } from "react"
import {
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { AlarmRow } from "@/components/alarm-row"
import { HomeScene } from "@/components/home-scene"
import { Button, IconButton } from "@/components/ui"
import { colors, fonts, radius, space } from "@/constants/theme"
import {
  getAlarmPermissionState,
  IS_PREVIEW,
  openPermissionSettings,
  permissionProblems,
  requestAlarmPermissions,
  type PermissionProblem,
} from "@/lib/alarm-service"
import { useAlarms } from "@/lib/alarms-context"
import { useCoords } from "@/lib/location"
import { averageSleep } from "@/lib/score"
import { useSettings } from "@/lib/settings"
import { clockTime, skyAt, sunTimes, wakeVsSunrise } from "@/lib/sun"
import { taskInfo } from "@/lib/tasks"
import {
  currentStreak,
  describeDays,
  describeNext,
  displayTime,
  formatLongDate,
  greeting,
  nextRing,
  timeParts,
} from "@/lib/time"
import { useWeather, weatherIcon } from "@/lib/weather"

// What to tell the person when the phone won't let alarms ring properly.
const PROBLEM_TEXT: Record<PermissionProblem, string> = {
  exactAlarm: "Alarms aren’t allowed, so they can’t ring on time.",
  notifications: "Notifications are off for this app.",
  fullScreen: "Alarms can’t show on the lock screen.",
}

// Notifications can be allowed with Android's own pop-up, if it hasn't been refused for good.
// Only if that doesn't fix it, the settings page opens.
async function fixProblem(problem: PermissionProblem): Promise<PermissionProblem[]> {
  if (problem === "notifications") {
    const remaining = permissionProblems(await requestAlarmPermissions())
    if (!remaining.includes("notifications")) return remaining
  }
  await openPermissionSettings(problem)
  return permissionProblems(await getAlarmPermissionState())
}

// In the Android app: watches the alarm permissions, again each time the app comes back.
function usePermissionProblems(active: boolean) {
  const [problems, setProblems] = useState<PermissionProblem[]>([])
  useEffect(() => {
    if (IS_PREVIEW || !active) return
    const refresh = () => getAlarmPermissionState().then((state) => setProblems(permissionProblems(state)))
    refresh()
    const subscription = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh()
    })
    return () => subscription.remove()
  }, [active])
  const fix = (problem: PermissionProblem) => fixProblem(problem).then(setProblems)
  return { problems, fix }
}

export default function HomeScreen() {
  const { ready, alarms, records, setEnabled } = useAlarms()
  const { ready: settingsReady, settings } = useSettings()
  const coords = useCoords()
  const [now, setNow] = useState(() => new Date())
  const weather = useWeather(coords)
  const { width, height } = useWindowDimensions()
  const [textBottom, setTextBottom] = useState(0)
  const focused = useIsFocused() // pause the scene's animations while another screen is open
  const { problems, fix: fixPermission } = usePermissionProblems(focused)

  // Refresh the "Rings in..." text every 30 seconds.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const upcoming = alarms
    .filter((alarm) => alarm.enabled)
    .map((alarm) => ({ alarm, at: nextRing(alarm, now) }))
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0]

  const streak = currentStreak(records, now)
  const sleepAverage = averageSleep(records)

  // The real sky right now, and today's sunrise and sunset.
  const sky = skyAt(now, coords)
  const night = sky.sun.altitude < -4
  const today = sunTimes(now, coords)
  const about = coords.approximate ? "≈ " : ""
  const sunNote = upcoming ? wakeVsSunrise(upcoming.at, coords) : null
  const heroTime = upcoming ? timeParts(upcoming.alarm.hour, upcoming.alarm.minute) : null

  const openEditor = (id: string) => router.push({ pathname: "/alarm/[id]", params: { id } })

  if (!ready || !settingsReady) return <View style={styles.screen} />

  // The welcome screens, once, on the first launch.
  if (!settings.onboarded) return <Redirect href="/onboarding" />

  const sceneHeight = Math.max(500, Math.round(height * 0.62))

  return (
    <View
      style={styles.screen}
      // On Android the alarm editor is a sheet over this screen, which stays drawn behind it.
      // TalkBack must not reach this screen's buttons then (as on the iPhone).
      importantForAccessibility={focused ? "auto" : "no-hide-descendants"}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* The top of the screen is one scene: the real sky, the weather and a little landscape */}
        <View style={{ height: sceneHeight }}>
          <HomeScene
            sky={sky}
            weather={weather}
            coords={coords}
            width={width}
            height={sceneHeight}
            skyTop={textBottom + 36}
            groundColor={colors.night}
            active={focused}
          />
          <SafeAreaView edges={["top"]} style={styles.sceneContent}>
            <View
              onLayout={(e) =>
                setTextBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height)
              }
            >
              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text style={styles.date}>{formatLongDate(now)}</Text>
                  <Text style={styles.title} accessibilityRole="header">
                    {greeting(now)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => router.push("/settings")}
                  accessibilityRole="button"
                  accessibilityLabel="Settings"
                  hitSlop={4}
                  style={({ pressed }) => [styles.gear, pressed && styles.pressed]}
                >
                  <Ionicons name="settings-outline" size={24} color={colors.moon} />
                </Pressable>
                <IconButton icon="add" label="Add alarm" onPress={() => openEditor("new")} />
              </View>

              <View style={styles.hero}>
                <View style={styles.heroTop}>
                  {upcoming ? (
                    // A label, so the big time isn't mistaken for the current clock.
                    <View style={styles.nextLabel}>
                      <Ionicons name="alarm" size={16} color={colors.dawn} />
                      <Text style={styles.nextLabelText}>Next alarm</Text>
                    </View>
                  ) : (
                    <Text style={styles.heroCaption}>No alarm is on</Text>
                  )}
                  {weather ? (
                    <View
                      style={styles.weatherChip}
                      accessible
                      accessibilityLabel={`${Math.round(weather.temperature)} degrees, ${weather.label}`}
                    >
                      <Ionicons name={weatherIcon(weather, night)} size={16} color={colors.moon} />
                      <Text style={styles.weatherTemp}>{Math.round(weather.temperature)}°</Text>
                    </View>
                  ) : null}
                </View>
                {upcoming && heroTime ? (
                  <>
                    <View
                      accessible
                      accessibilityLabel={`Next alarm at ${displayTime(upcoming.alarm.hour, upcoming.alarm.minute)}. ${describeNext(upcoming.at, now)}`}
                    >
                      <Text style={styles.heroTime}>
                        {heroTime.time}
                        {heroTime.period ? (
                          <Text style={styles.heroPeriod}> {heroTime.period}</Text>
                        ) : null}
                      </Text>
                      <Text style={styles.heroWhen}>{describeNext(upcoming.at, now)}</Text>
                    </View>
                    <Text style={styles.heroDetail}>
                      {upcoming.alarm.label || describeDays(upcoming.alarm.days)}, then{" "}
                      {taskInfo(upcoming.alarm.task).title.toLowerCase()}
                    </Text>
                    {sunNote ? (
                      <View style={styles.sunNote}>
                        <Ionicons name="sunny" size={14} color={colors.dawn} />
                        <Text style={styles.sunNoteText}>
                          {about}
                          {sunNote}
                        </Text>
                      </View>
                    ) : null}
                  </>
                ) : (
                  <>
                    <Text style={styles.heroFree}>Free morning</Text>
                    <Text style={styles.heroDetail}>
                      {alarms.length > 0
                        ? "Turn an alarm on below to get up on time."
                        : "Tap + to set your first alarm."}
                    </Text>
                  </>
                )}
              </View>
            </View>
          </SafeAreaView>
        </View>

        <View style={styles.content}>
          {problems.length > 0 ? (
            <View style={styles.banner} accessibilityRole="alert">
              <View style={styles.bannerTop}>
                <Ionicons name="alert-circle" size={20} color={colors.rose} />
                <Text style={styles.bannerTitle}>Your alarms may not ring</Text>
              </View>
              <Text style={styles.bannerText}>{PROBLEM_TEXT[problems[0]]}</Text>
              <Button
                label={problems[0] === "notifications" ? "Allow notifications" : "Fix it in settings"}
                variant="secondary"
                onPress={() => fixPermission(problems[0])}
              />
            </View>
          ) : null}

          <View style={styles.sunRow}>
            <View style={styles.stat}>
              <Ionicons name="sunny-outline" size={16} color={colors.dawn} />
              <Text style={styles.statText}>
                Sunrise {about}
                {clockTime(today.sunrise)}
              </Text>
            </View>
            <View style={styles.stat}>
              <Ionicons name="moon-outline" size={16} color={colors.mist} />
              <Text style={styles.statText}>
                Sunset {about}
                {clockTime(today.sunset)}
              </Text>
            </View>
          </View>

          {/* Tap your streak to open "Your mornings", which shows the data from the server */}
          {records.length > 0 ? (
            <Pressable
              onPress={() => router.push("/stats")}
              accessibilityRole="button"
              accessibilityLabel={
                (streak === 1 ? "1 morning in a row" : `${streak} mornings in a row`) +
                (sleepAverage !== null ? `, sleep ${sleepAverage} out of 10 lately` : "")
              }
              accessibilityHint="Opens your mornings"
              style={({ pressed }) => [styles.streakRow, pressed && styles.pressed]}
            >
              <View style={styles.stat}>
                <Ionicons name="flame" size={16} color={colors.dawn} />
                <Text style={styles.statText}>
                  {streak === 1 ? "1 morning in a row" : `${streak} mornings in a row`}
                </Text>
              </View>
              {sleepAverage !== null ? (
                <View style={styles.stat}>
                  <Ionicons name="bed" size={16} color={colors.dawn} />
                  <Text style={styles.statText}>Sleep {sleepAverage}/10 lately</Text>
                </View>
              ) : null}
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.mist}
                style={styles.streakArrow}
              />
            </Pressable>
          ) : null}

          {alarms.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Set your first alarm</Text>
              <Text style={styles.emptyText}>
                Pick a time and the task that gets you out of bed.
              </Text>
              <Button label="Add an alarm" icon="add" onPress={() => openEditor("new")} />
            </View>
          ) : (
            <View style={styles.list}>
              <Text style={styles.listTitle}>Your alarms</Text>
              <View style={styles.group}>
                {alarms.map((alarm, index) => (
                  <Fragment key={alarm.id}>
                    {index > 0 ? <View style={styles.divider} /> : null}
                    <AlarmRow
                      alarm={alarm}
                      onPress={() => openEditor(alarm.id)}
                      onToggle={(enabled) => setEnabled(alarm.id, enabled)}
                    />
                  </Fragment>
                ))}
              </View>
            </View>
          )}

          {IS_PREVIEW ? (
            <View style={styles.preview}>
              <Ionicons name="information-circle-outline" size={16} color={colors.mist} />
              <Text style={styles.previewText}>
                Preview: real alarms ring in the Android app. Here, open an alarm and tap Test
                wake-up to try it.
              </Text>
            </View>
          ) : null}

          {weather ? <Text style={styles.credit}>Weather data by Open-Meteo.com</Text> : null}
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.night,
  },
  content: {
    paddingHorizontal: space.lg - 4,
    gap: space.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingTop: space.md,
    paddingHorizontal: 4,
  },
  headerText: {
    flex: 1,
  },
  gear: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(11, 13, 34, 0.45)",
  },
  nextLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  nextLabelText: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.dawn,
  },
  heroPeriod: {
    fontSize: 30,
  },
  heroWhen: {
    fontSize: 15,
    color: colors.moon,
    marginTop: -4,
    marginBottom: 6,
  },
  date: {
    fontSize: 14,
    color: colors.mist,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 28,
    color: colors.moon,
  },
  scroll: {
    paddingBottom: space.xl * 2,
  },
  sceneContent: {
    paddingHorizontal: space.lg - 4,
  },
  // The next alarm, written straight onto the sky
  hero: {
    marginTop: space.lg,
    paddingHorizontal: 4,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  weatherChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: "rgba(11, 13, 34, 0.45)",
  },
  weatherTemp: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.moon,
  },
  sunNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  sunNoteText: {
    fontSize: 14,
    color: colors.moon,
  },
  heroCaption: {
    flex: 1,
    fontSize: 15,
    color: colors.mist,
  },
  heroTime: {
    fontFamily: fonts.light,
    fontSize: 80,
    lineHeight: 92,
    color: colors.moon,
    fontVariant: ["tabular-nums"],
  },
  heroFree: {
    fontFamily: fonts.light,
    fontSize: 44,
    lineHeight: 64,
    marginVertical: 14,
    color: colors.moon,
  },
  heroDetail: {
    fontSize: 16,
    color: colors.moon,
  },
  sunRow: {
    flexDirection: "row",
    gap: space.lg,
    paddingHorizontal: 6,
    marginTop: -space.md,
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statText: {
    fontSize: 14,
    color: colors.mist,
  },
  streakRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.lg,
    paddingHorizontal: 6,
    marginTop: -space.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  streakArrow: {
    marginLeft: "auto",
  },
  // Alarm list
  list: {
    gap: space.sm + 2,
  },
  listTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.mist,
    paddingHorizontal: 4,
  },
  group: {
    backgroundColor: colors.dusk,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.haze,
    marginLeft: 18,
  },
  // Empty state
  empty: {
    alignItems: "center",
    gap: space.sm,
    paddingTop: space.md,
    paddingHorizontal: space.lg,
  },
  emptyTitle: {
    fontFamily: fonts.semibold,
    fontSize: 20,
    color: colors.moon,
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.mist,
    textAlign: "center",
    marginBottom: space.sm,
  },
  // Permission banner
  banner: {
    backgroundColor: colors.dusk,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.sm,
    borderWidth: 1,
    borderColor: colors.rose,
  },
  bannerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  bannerTitle: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.moon,
  },
  bannerText: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.moon,
  },
  // Preview note
  preview: {
    flexDirection: "row",
    gap: space.sm,
    paddingHorizontal: space.sm,
  },
  previewText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: colors.mist,
  },
  credit: {
    fontSize: 12,
    color: colors.mist,
    textAlign: "center",
  },
})