import type { ReactNode } from "react"
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { ScreenHeader } from "@/components/screen-header"
import { colors, fonts, radius, space } from "@/constants/theme"

// The privacy page, in the app. The same text is in docs/PRIVACY.md: change both together.

const ON_PHONE = [
  "Your alarms: time, days, label, task, difficulty, and the code you scan for the Scan task.",
  "Your settings.",
  "Your location, if you allow it. It is used on the phone to work out sunrise and sunset.",
  "Camera: the Scan task looks at the camera live to read a code. No photo is taken or saved.",
  "Motion sensor: only read while the Shake task is on screen.",
]

const ON_SERVER = [
  "When you finished the task, and your local date",
  "The alarm time and which task it was",
  "How long it took you to get up",
  "Your sleep grade, if you gave one",
  "The wake-up check result, if there was one",
]

export default function PrivacyScreen() {
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScreenHeader title="Privacy" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.text}>
          Wake-Up Alarm is a student project. It has no accounts, no ads and no tracking.
        </Text>

        <Block title="Only on your phone">
          <Bullets items={ON_PHONE} />
        </Block>

        <Block title="Sent to our server">
          <Text style={styles.text}>One entry per wake-up, for “Your mornings”:</Text>
          <Bullets items={ON_SERVER} />
          <Text style={styles.text}>
            That’s all. No name, email, phone number, location, alarm labels or scan codes. Each
            phone gets a random id and a secret key; only that key can read or change the phone’s
            data, and every connection is encrypted.
          </Text>
        </Block>

        <Block title="Sent to the weather service">
          <Text style={styles.text}>
            To show the weather, the app asks{" "}
            <Text
              style={styles.link}
              accessibilityRole="link"
              onPress={() => Linking.openURL("https://open-meteo.com/")}
            >
              Open-Meteo
            </Text>{" "}
            for the forecast at your location, rounded to about 100 meters. Without location
            permission, no request is made.
          </Text>
        </Block>

        <Block title="Deleting your data">
          <Text style={styles.text}>
            Settings → “Delete my data from the server” removes every wake-up and the phone’s key
            from the server straight away. Uninstalling the app removes everything on the phone.
          </Text>
        </Block>
      </ScrollView>
    </SafeAreaView>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.block}>
      <Text style={styles.blockTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  )
}

function Bullets({ items }: { items: string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((item) => (
        <View key={item} style={styles.bullet}>
          <Text style={styles.dot}>•</Text>
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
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
    paddingBottom: space.xl,
    gap: space.md,
  },
  block: {
    backgroundColor: colors.dusk,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.sm,
  },
  blockTitle: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.moon,
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.moon,
  },
  bullets: {
    gap: 6,
  },
  bullet: {
    flexDirection: "row",
    gap: space.sm,
  },
  dot: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.dawn,
  },
  bulletText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: colors.moon,
  },
  link: {
    color: colors.dawn,
    textDecorationLine: "underline",
  },
})
