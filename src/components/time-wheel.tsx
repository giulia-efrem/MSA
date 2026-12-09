import * as Haptics from "expo-haptics"
import { memo, useEffect, useRef, useState } from "react"
import {
  Animated,
  Platform,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native"

// The iPhone's time wheel, drawn by the app so Android has the same one. The iPhone keeps its
// own (src/app/alarm/[id].tsx). Each column scrolls and snaps; the row in the grey band in the
// middle is the time. Hours and minutes go round, like on the iPhone.

const ROW = 36 // height of one row
const HEIGHT = 216 // the iPhone's wheel is this tall
const PAD = (HEIGHT - ROW) / 2 // lets the first and last rows reach the middle
const ROWS_PER_COLUMN = 150 // hours and minutes are repeated this often, so they seem endless

const HOURS_12 = ["12", ...Array.from({ length: 11 }, (_, i) => String(i + 1))]
const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"))
const PERIODS = ["AM", "PM"]

type TimeWheelProps = {
  hour: number // 0 to 23
  minute: number
  use24Hour: boolean
  color: string
  onChange: (hour: number, minute: number) => void
}

export function TimeWheel({ hour, minute, use24Hour, color, onChange }: TimeWheelProps) {
  const pm = hour >= 12
  return (
    <View style={styles.wheel}>
      <View style={styles.band} />
      <Column
        key={use24Hour ? "24" : "12"}
        label="Hour"
        values={use24Hour ? HOURS_24 : HOURS_12}
        index={use24Hour ? hour : hour % 12}
        onChange={(i) => onChange(use24Hour ? i : i + (pm ? 12 : 0), minute)}
        loop
        align="right"
        color={color}
      />
      <Column
        label="Minute"
        values={MINUTES}
        index={minute}
        onChange={(i) => onChange(hour, i)}
        loop
        align="center"
        color={color}
      />
      {use24Hour ? null : (
        <Column
          label="AM or PM"
          values={PERIODS}
          index={pm ? 1 : 0}
          onChange={(i) => onChange((hour % 12) + (i === 1 ? 12 : 0), minute)}
          loop={false}
          align="left"
          color={color}
        />
      )}
    </View>
  )
}

type ColumnProps = {
  label: string // for screen readers
  values: string[]
  index: number
  onChange: (index: number) => void
  loop: boolean
  align: "left" | "center" | "right"
  color: string
}

function Column({ label, values, index, onChange, loop, align, color }: ColumnProps) {
  const count = values.length
  let copies = loop ? Math.ceil(ROWS_PER_COLUMN / count) : 1
  if (copies % 2 === 0) copies += 1 // an odd number, so there is a middle copy to start in
  const middle = Math.floor(copies / 2) * count // first row of the middle copy
  const rows = copies * count

  const scroller = useRef<ScrollViewInstance>(null)
  const [start] = useState(() => ({ x: 0, y: (middle + index) * ROW }))
  // Where the column may stop: every row exactly. (A plain "every 36" isn't exact on Android:
  // 36 is 94.5 pixels on some phones, rounded down to 94, and the error adds up row by row.)
  const [stops] = useState(() => Array.from({ length: rows }, (_, row) => row * ROW))
  const [scrollY] = useState(() => new Animated.Value(start.y))
  // Where the column is right now, and the value it last settled on.
  const at = useRef({ y: start.y, row: middle + index, value: index })
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(settleTimer.current), [])

  // The value was changed from outside (or by a screen reader): turn the column to it.
  useEffect(() => {
    const now = at.current
    if (now.value === index) return
    const row = now.row - (now.row % count) + index
    now.value = index
    scroller.current?.scrollTo({ y: row * ROW, animated: true })
  }, [index, count])

  const [onScroll] = useState(() =>
    Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true }),
  )

  // Follow the scrolling. Each row the column passes ticks, like the iPhone's wheel.
  useEffect(() => {
    const id = scrollY.addListener(({ value }) => {
      const row = Math.round(value / ROW)
      if (row !== at.current.row && Platform.OS !== "web") Haptics.selectionAsync()
      at.current.y = value
      at.current.row = row
    })
    return () => scrollY.removeListener(id)
  }, [scrollY])

  // The column stopped: take its value, and jump back to the middle copy (it looks the same)
  // so it can keep going round.
  function settle() {
    const row = Math.min(rows - 1, Math.max(0, Math.round(at.current.y / ROW)))
    const value = row % count
    if (loop && Math.floor(row / count) !== Math.floor(middle / count)) {
      at.current.row = middle + value
      at.current.y = (middle + value) * ROW
      scroller.current?.scrollTo({ y: at.current.y, animated: false })
    }
    if (value !== at.current.value) {
      at.current.value = value
      onChange(value)
    }
  }

  // After a slow release there may be no momentum: settle a moment later unless it starts.
  function onScrollEndDrag() {
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(settle, 150)
  }

  function onMomentumScrollBegin() {
    clearTimeout(settleTimer.current)
  }

  return (
    <View
      style={styles.column}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: values[index] }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        onChange((index + (e.nativeEvent.actionName === "increment" ? 1 : -1) + count) % count)
      }
    >
      <Animated.ScrollView
        ref={scroller}
        contentOffset={start}
        contentContainerStyle={styles.content}
        snapToOffsets={stops}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        overScrollMode="never"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollBegin={onMomentumScrollBegin}
        onMomentumScrollEnd={settle}
        importantForAccessibility="no-hide-descendants"
      >
        {Array.from({ length: rows }, (_, row) => (
          <Row
            key={row}
            row={row}
            text={values[row % count]}
            scrollY={scrollY}
            align={align}
            color={color}
          />
        ))}
      </Animated.ScrollView>
    </View>
  )
}

// Rows tilt away and fade the further they are from the middle, like on a turning drum.
const STEPS = [-3, -2, -1, 0, 1, 2, 3] // rows away from the middle (negative: below it)
const TILT = ["-60deg", "-40deg", "-20deg", "0deg", "20deg", "40deg", "60deg"]
const FADE = [0.15, 0.35, 0.7, 1, 0.7, 0.35, 0.15]
const RADIUS = ROW / ((20 * Math.PI) / 180) // the drum on which a row is 20 degrees
// Rows on a drum get closer together towards the edges: pull each one that far to the middle.
const PULL = STEPS.map(
  (s) => Math.sign(s) * (Math.abs(s) * ROW - RADIUS * Math.sin((Math.abs(s) * Math.PI) / 9)),
)

type RowProps = {
  row: number
  text: string
  scrollY: Animated.Value
  align: "left" | "center" | "right"
  color: string
}

// memo: a row never changes, so it's drawn once and only its animation runs.
const Row = memo(function Row({ row, text, scrollY, align, color }: RowProps) {
  const inputRange = STEPS.map((s) => (row + s) * ROW)
  const look = <T extends number | string>(outputRange: T[]) =>
    scrollY.interpolate<T>({ inputRange, outputRange, extrapolate: "clamp" })
  return (
    <Animated.Text
      style={[
        styles.row,
        { color, textAlign: align, opacity: look(FADE) },
        { transform: [{ perspective: 600 }, { translateY: look(PULL) }, { rotateX: look(TILT) }] },
      ]}
    >
      {text}
    </Animated.Text>
  )
})

const styles = StyleSheet.create({
  wheel: {
    height: HEIGHT,
    flexDirection: "row",
    justifyContent: "center",
    alignSelf: "stretch",
  },
  band: {
    position: "absolute",
    top: PAD,
    left: 12,
    right: 12,
    height: ROW,
    borderRadius: 8,
    backgroundColor: "rgba(118, 118, 128, 0.24)", // the iPhone's grey band
  },
  column: {
    width: 72,
    height: HEIGHT,
    overflow: "hidden",
  },
  content: {
    paddingVertical: PAD,
  },
  row: {
    height: ROW,
    lineHeight: ROW,
    fontSize: 22,
    paddingHorizontal: 10,
    fontVariant: ["tabular-nums"],
  },
})
