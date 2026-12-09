import type { ReactNode } from "react"
import { useEffect, useState } from "react"
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { colors } from "@/constants/theme"

// Controls that look the same on Android as on the iPhone. The iPhone uses its own; Android's own
// look different (a flat switch, a round spinner, no sheets), so there the app draws the iPhone's.

// Read when drawing (not once at the start), so tests can try both phones.
const isIOS = () => Platform.OS === "ios"

// ---------- Toggle: an on/off switch ----------

type ToggleProps = {
  value: boolean
  onValueChange: (value: boolean) => void
  accessibilityLabel: string
}

export function Toggle({ value, onValueChange, accessibilityLabel }: ToggleProps) {
  if (isIOS()) {
    return (
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.haze, true: colors.dawn }}
        thumbColor={colors.moon}
        ios_backgroundColor={colors.haze}
        accessibilityLabel={accessibilityLabel}
      />
    )
  }
  return (
    <DrawnSwitch
      value={value}
      onValueChange={onValueChange}
      accessibilityLabel={accessibilityLabel}
    />
  )
}

// The iPhone's switch: a 51 × 31 pill with a round thumb that slides across.
function DrawnSwitch({ value, onValueChange, accessibilityLabel }: ToggleProps) {
  const [on] = useState(() => new Animated.Value(value ? 1 : 0))
  useEffect(() => {
    Animated.timing(on, {
      toValue: value ? 1 : 0,
      duration: 200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start()
  }, [on, value])
  const slide = on.interpolate({ inputRange: [0, 1], outputRange: [0, 20] })

  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      style={styles.track}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.trackOn, { opacity: on }]} />
      <Animated.View style={[styles.thumb, { transform: [{ translateX: slide }] }]} />
    </Pressable>
  )
}

// ---------- Spinner: "loading" ----------

export function Spinner({ color }: { color: string }) {
  if (isIOS()) return <ActivityIndicator color={color} />
  return <DrawnSpinner color={color} />
}

// The iPhone's spinner: 8 short spokes, the brightest one going round in steps.
const SPOKES = [1, 0.85, 0.7, 0.58, 0.47, 0.38, 0.3, 0.24]

function DrawnSpinner({ color }: { color: string }) {
  const [turn] = useState(() => new Animated.Value(0))
  useEffect(() => {
    const spin = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: 800,
        easing: (t) => Math.floor(t * 8) / 8, // jumps from spoke to spoke
        useNativeDriver: true,
      }),
    )
    spin.start()
    return () => spin.stop()
  }, [turn])

  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] })
  return (
    <Animated.View
      style={[styles.spinner, { transform: [{ rotate }] }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      {SPOKES.map((opacity, i) => (
        // Each spoke sits at the top of its own full-size square, turned 45 degrees further back.
        <View
          key={i}
          style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${-45 * i}deg` }] }]}
        >
          <View style={[styles.spoke, { backgroundColor: color, opacity }]} />
        </View>
      ))}
    </Animated.View>
  )
}

// ---------- PageSheet: a screen shown as a card ----------

// The iPhone shows the alarm editor and "Register a code" as a sheet: a card with round top
// corners that leaves a strip of the screen behind it at the top. On Android the screen draws
// it itself (the editor is a transparent screen, see src/app/_layout.tsx).
export function PageSheet({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  if (isIOS()) return <>{children}</>
  return (
    <View style={styles.backdrop}>
      <View style={[styles.sheet, { marginTop: insets.top + 10 }]}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  track: {
    width: 51,
    height: 31,
    borderRadius: 15.5,
    backgroundColor: colors.haze,
    justifyContent: "center",
  },
  trackOn: {
    borderRadius: 15.5,
    backgroundColor: colors.dawn,
  },
  thumb: {
    width: 27,
    height: 27,
    borderRadius: 13.5,
    marginLeft: 2,
    backgroundColor: colors.moon,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
  spinner: {
    width: 20,
    height: 20,
  },
  spoke: {
    position: "absolute",
    top: 0,
    left: 8.75,
    width: 2.5,
    height: 6,
    borderRadius: 1.25,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  sheet: {
    flex: 1,
    overflow: "hidden",
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    backgroundColor: colors.night,
  },
})
