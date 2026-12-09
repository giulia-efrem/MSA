import {
  Sora_300Light,
  Sora_400Regular,
  Sora_600SemiBold,
  useFonts,
} from "@expo-google-fonts/sora"
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { Platform, View } from "react-native"

import { AlertHost } from "@/components/alert"
import { colors } from "@/constants/theme"
import { AlarmsProvider } from "@/lib/alarms-context"
import { SettingsProvider } from "@/lib/settings"
import { useAlarmLaunch } from "@/lib/use-alarm-launch"

// The alarm editor is a sheet. The iPhone makes it itself; on Android it's a see-through screen
// that slides up and draws the sheet itself (PageSheet in src/components/controls.tsx).
const EDITOR_OPTIONS =
  Platform.OS === "ios"
    ? ({ presentation: "modal" } as const)
    : ({
        presentation: "transparentModal",
        animation: "slide_from_bottom",
        contentStyle: { backgroundColor: "transparent" },
      } as const)

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Sora_300Light, Sora_400Regular, Sora_600SemiBold })

  // When a real alarm opened the app (or is still ringing), go straight to its task.
  useAlarmLaunch(fontsLoaded)

  // Show a plain night-colored screen for the split second the fonts take to load.
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.night }} />

  return (
    <SettingsProvider>
      <AlarmsProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.night },
            // Screens slide in from the right like on the iPhone (Android only; the iPhone
            // already does this).
            animation: "ios_from_right",
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="alarm/[id]" options={EDITOR_OPTIONS} />
          <Stack.Screen
            name="ring/[id]"
            options={{ presentation: "fullScreenModal", gestureEnabled: false, animation: "fade" }}
          />
          <Stack.Screen
            name="check/[id]"
            options={{ presentation: "fullScreenModal", gestureEnabled: false, animation: "fade" }}
          />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: "fade" }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="privacy" />
        </Stack>
        <AlertHost />
      </AlarmsProvider>
    </SettingsProvider>
  )
}
