import { Ionicons } from "@expo/vector-icons"
import Constants from "expo-constants"
import { router } from "expo-router"
import { useState, type ComponentProps } from "react"
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { ScreenHeader } from "@/components/screen-header"
import { TaskPicker } from "@/components/task-picker"
import { Button, Section, Segmented } from "@/components/ui"
import { colors, fonts, radius, space } from "@/constants/theme"
import { IN_EXPO_GO, IS_PREVIEW, openBatterySettings } from "@/lib/alarm-service"
import { deleteMyData, serverAddress } from "@/lib/api"
import { useSettings } from "@/lib/settings"
import { DIFFICULTIES, difficultyHint } from "@/lib/tasks"

type IconName = ComponentProps<typeof Ionicons>["name"]

export default function SettingsScreen() {
  const { settings, updateSettings } = useSettings()
  const [deleting, setDeleting] = useState(false)
  const version = Constants.expoConfig?.version ?? "1.0.0"
  const edition = IN_EXPO_GO ? "Expo Go preview" : IS_PREVIEW ? "Preview" : "Android app"

  function confirmDelete() {
    Alert.alert(
      "Delete your data from the server?",
      "Your mornings and sleep grades are removed from the server. They stay on this phone, but won’t be sent again.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true)
            try {
              await deleteMyData()
              Alert.alert("Deleted", "The server no longer has any of your data.")
            } catch {
              Alert.alert("Couldn’t delete", "Check your internet connection and try again.")
            } finally {
              setDeleting(false)
            }
          },
        },
      ],
    )
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.group} accessibilityRole="header">
          New alarms
        </Text>
        <Section title="Default task">
          <TaskPicker
            value={settings.defaultTask}
            onChange={(defaultTask) => updateSettings({ defaultTask })}
          />
        </Section>
        <Section
          title="Default difficulty"
          hint={difficultyHint(settings.defaultTask, settings.defaultDifficulty)}
        >
          <Segmented
            options={DIFFICULTIES}
            value={settings.defaultDifficulty}
            onChange={(defaultDifficulty) => updateSettings({ defaultDifficulty })}
          />
        </Section>

        <Text style={styles.group} accessibilityRole="header">
          Ringing
        </Text>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <Ionicons name="phone-portrait-outline" size={22} color={colors.dawn} />
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Vibrate</Text>
              <Text style={styles.rowHint}>The phone vibrates while an alarm rings.</Text>
            </View>
            <Switch
              value={settings.vibration}
              onValueChange={(vibration) => updateSettings({ vibration })}
              trackColor={{ false: colors.haze, true: colors.dawn }}
              thumbColor={colors.moon}
              ios_backgroundColor={colors.haze}
              accessibilityLabel="Vibrate while an alarm rings"
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Ionicons name="battery-charging-outline" size={22} color={colors.dawn} />
            <Text style={styles.rowTitle}>Battery tip</Text>
          </View>
          <Text style={styles.cardText}>
            Some phones (Samsung, Xiaomi, Oppo, Huawei and others) stop apps in the background to
            save battery, and that can delay alarms. Let Wake-Up Alarm run without battery limits:
            find it in the list and choose “Don’t optimize” or “Unrestricted”.
          </Text>
          {IS_PREVIEW ? (
            <Text style={styles.rowHint}>Real alarms ring in the Android app.</Text>
          ) : (
            <Button label="Open battery settings" variant="secondary" onPress={openBatterySettings} />
          )}
        </View>

        <Text style={styles.group} accessibilityRole="header">
          Your data
        </Text>
        <View style={styles.card}>
          <LinkRow
            icon="shield-checkmark-outline"
            title="Privacy"
            hint="What’s kept on your phone and on the server"
            onPress={() => router.push("/privacy")}
          />
        </View>
        {serverAddress() ? (
          <View style={styles.deleteRow}>
            {deleting ? (
              <ActivityIndicator color={colors.rose} />
            ) : (
              <Button
                label="Delete my data from the server"
                icon="trash-outline"
                variant="danger"
                onPress={confirmDelete}
              />
            )}
          </View>
        ) : null}

        <Text style={styles.group} accessibilityRole="header">
          About
        </Text>
        <View style={styles.card}>
          <Text style={styles.rowTitle}>Wake-Up Alarm</Text>
          <Text style={styles.rowHint}>
            Version {version} · {edition}
          </Text>
          <Pressable
            onPress={() => Linking.openURL("https://open-meteo.com/")}
            accessibilityRole="link"
            hitSlop={8}
            style={styles.creditLink}
          >
            <Text style={styles.rowHint}>
              Weather data by <Text style={styles.link}>Open-Meteo.com</Text> (CC BY 4.0)
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

type LinkRowProps = { icon: IconName; title: string; hint: string; onPress: () => void }

function LinkRow({ icon, title, hint, onPress }: LinkRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={hint}
      style={({ pressed }) => [styles.switchRow, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={22} color={colors.dawn} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowHint}>{hint}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.mist} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.night,
  },
  content: {
    paddingHorizontal: space.lg - 4,
    paddingBottom: space.xl,
    gap: space.md,
  },
  group: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.dawn,
    marginTop: space.sm,
  },
  card: {
    backgroundColor: colors.dusk,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.sm + 4,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm + 4,
  },
  cardText: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.moon,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm + 4,
    minHeight: 44,
  },
  pressed: {
    opacity: 0.6,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.moon,
  },
  rowHint: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.mist,
  },
  deleteRow: {
    minHeight: 56,
    justifyContent: "center",
  },
  creditLink: {
    minHeight: 44,
    justifyContent: "center",
  },
  link: {
    color: colors.dawn,
    textDecorationLine: "underline",
  },
})
