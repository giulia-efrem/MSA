import { Ionicons } from "@expo/vector-icons"
import * as Haptics from "expo-haptics"
import { useState } from "react"
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from "react-native"

import { colors, fonts, radius, space } from "@/constants/theme"
import { inkColor, INKS, makeRound, rightAnswer, spokenRound, type InkName } from "@/lib/stroop"
import { COLORS_ROUNDS, taskInfo } from "@/lib/tasks"
import type { TaskProps } from "@/lib/types"

const ACCENT = taskInfo("colors").color

// The Colors task: tap the color of the ink, not the word. On hard, some rounds say
// "Tap the word" instead. A wrong tap takes you back one round.
export function ColorsTask({ difficulty, onActivity, onComplete }: TaskProps) {
  const total = COLORS_ROUNDS[difficulty]
  const [done, setDone] = useState(0) // rounds answered right so far
  const [round, setRound] = useState(() => makeRound(difficulty))
  const [wrong, setWrong] = useState(false) // the last tap was wrong
  const [finished, setFinished] = useState(false)
  const [shake] = useState(() => new Animated.Value(0))

  function shakeScreen() {
    Animated.sequence([
      Animated.timing(shake, { toValue: 12, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -12, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start()
  }

  function tap(name: InkName) {
    if (finished) return
    onActivity()
    const next = makeRound(difficulty, round)

    if (name !== rightAnswer(round)) {
      const back = Math.max(0, done - 1)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      shakeScreen()
      setWrong(true)
      setDone(back)
      setRound(next)
      AccessibilityInfo.announceForAccessibility(
        `Not quite, back one round. Round ${back + 1} of ${total}. ${spokenRound(next)}`,
      )
      return
    }

    if (done + 1 === total) {
      setFinished(true)
      setDone(total)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      onComplete()
      return
    }

    Haptics.selectionAsync()
    setWrong(false)
    setDone(done + 1)
    setRound(next)
    AccessibilityInfo.announceForAccessibility(
      `Correct. Round ${done + 2} of ${total}. ${spokenRound(next)}`,
    )
  }

  const current = Math.min(done + 1, total)

  return (
    <Animated.View style={[styles.container, { transform: [{ translateX: shake }] }]}>
      <View style={styles.progress} accessible accessibilityLabel={`Round ${current} of ${total}`}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[styles.dot, i < current && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.wordArea} accessible accessibilityLabel={spokenRound(round)}>
        <View style={styles.instructionRow}>
          <Ionicons
            name={round.ask === "ink" ? "color-fill-outline" : "text-outline"}
            size={22}
            color={colors.moon}
          />
          <Text style={styles.instruction}>
            Tap the{" "}
            <Text style={styles.keyword}>{round.ask === "ink" ? "ink color" : "word"}</Text>
          </Text>
        </View>
        <Text
          style={[styles.word, { color: inkColor(round.ink) }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {round.word.toUpperCase()}
        </Text>
        <Text style={[styles.feedback, wrong && styles.feedbackWrong]}>
          {wrong ? "Not quite, back one round" : " "}
        </Text>
      </View>

      <View style={styles.buttons}>
        {INKS.map((ink) => (
          <Pressable
            key={ink.name}
            accessibilityRole="button"
            accessibilityLabel={ink.name}
            onPress={() => tap(ink.name)}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: ink.color },
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonText}>{ink.name}</Text>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
    gap: space.lg,
  },
  progress: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  dot: {
    width: 20,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.haze,
  },
  dotActive: {
    backgroundColor: ACCENT,
  },
  wordArea: {
    alignItems: "center",
    gap: space.md,
  },
  instructionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  instruction: {
    fontFamily: fonts.regular,
    fontSize: 20,
    color: colors.moon,
  },
  keyword: {
    fontFamily: fonts.semibold,
    textDecorationLine: "underline",
  },
  word: {
    fontFamily: fonts.semibold,
    fontSize: 56,
    letterSpacing: 2,
  },
  feedback: {
    fontSize: 15,
    color: colors.mist,
    minHeight: 22,
  },
  feedbackWrong: {
    color: colors.rose,
  },
  buttons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: space.sm + 4,
  },
  button: {
    width: "48%",
    height: 76,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonText: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.night,
  },
})
