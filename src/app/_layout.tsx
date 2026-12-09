import {
  Sora_300Light,
  Sora_400Regular,
  Sora_600SemiBold,
  useFonts,
} from "@expo-google-fonts/sora"
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { View } from "react-native"

import { colors } from "@/constants/theme"
import { AlarmsProvider } from "@/lib/alarms-context"
import { SettingsProvider } from "@/lib/settings"
import { useAlarmLaunch } from "@/lib/use-alarm-launch"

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
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="alarm/[id]" options={{ presentation: "modal" }} />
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
      </AlarmsProvider>
    </SettingsProvider>
  )
}
