import { useEffect, useState, useSyncExternalStore } from "react"
import {
  Alert,
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AlertButton,
} from "react-native"

// Dialogs like "Test alarm set" or "Delete this alarm?". Use showAlert exactly like Alert.alert.
// The iPhone shows its own dark alert. Android would show a white dialog with teal buttons, so
// there the app draws the iPhone's alert itself: same size, text and blue buttons.

type Dialog = { id: number; title: string; message?: string; buttons: AlertButton[] }

let queue: Dialog[] = [] // one dialog at a time, the next one waits
let nextId = 1
const listeners = new Set<() => void>()

function changed() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS === "ios") {
    Alert.alert(title, message, buttons)
    return
  }
  const withButtons = buttons?.length ? buttons : [{ text: "OK" }]
  queue = [...queue, { id: nextId++, title, message, buttons: withButtons }]
  changed()
}

function close(button?: AlertButton) {
  queue = queue.slice(1)
  changed()
  button?.onPress?.()
}

// Put once at the root of the app (src/app/_layout.tsx).
export function AlertHost() {
  const dialog = useSyncExternalStore(subscribe, () => queue[0] ?? null)
  if (!dialog) return null
  return <AlertBox key={dialog.id} dialog={dialog} />
}

function AlertBox({ dialog }: { dialog: Dialog }) {
  // Like the iPhone: it grows in from a little bigger while it fades in.
  const [scale] = useState(() => new Animated.Value(1.15))
  useEffect(() => {
    Animated.spring(scale, { toValue: 1, speed: 24, bounciness: 0, useNativeDriver: true }).start()
  }, [scale])

  // Two buttons sit side by side with Cancel on the left; more are stacked with Cancel last.
  const cancel = dialog.buttons.filter((b) => b.style === "cancel")
  const others = dialog.buttons.filter((b) => b.style !== "cancel")
  const sideBySide = dialog.buttons.length === 2
  const buttons = sideBySide ? [...cancel, ...others] : [...others, ...cancel]

  // Android's back button: the same as Cancel, or as the only button.
  const back = cancel[0] ?? (buttons.length === 1 ? buttons[0] : null)

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => back && close(back)}
    >
      <View style={styles.backdrop}>
        <Animated.View style={[styles.box, { transform: [{ scale }] }]} accessibilityViewIsModal>
          <View style={styles.texts}>
            <Text style={styles.title} accessibilityRole="header">
              {dialog.title}
            </Text>
            {dialog.message ? <Text style={styles.message}>{dialog.message}</Text> : null}
          </View>
          <View style={sideBySide ? styles.row : undefined}>
            {buttons.map((button, i) => (
              <Pressable
                key={`${i}-${button.text}`}
                onPress={() => close(button)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.button,
                  sideBySide && styles.half,
                  sideBySide && i > 0 && styles.divider,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.buttonText,
                    button.style === "cancel" && styles.cancelText,
                    button.style === "destructive" && styles.destructiveText,
                  ]}
                  numberOfLines={1}
                >
                  {button.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>
  )
}

// The iPhone's dark alert (iOS system colors in dark mode).
const IOS_BLUE = "#0A84FF"
const IOS_RED = "#FF453A"
const HAIRLINE = "rgba(84, 84, 88, 0.65)"

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.48)",
  },
  box: {
    width: 270,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#2C2C2E",
  },
  texts: {
    paddingHorizontal: 16,
    paddingTop: 19,
    paddingBottom: 19,
    gap: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    color: "#FFFFFF",
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: HAIRLINE,
  },
  half: {
    flex: 1,
  },
  divider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: HAIRLINE,
  },
  pressed: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  buttonText: {
    fontSize: 17,
    color: IOS_BLUE,
  },
  cancelText: {
    fontWeight: "600",
  },
  destructiveText: {
    color: IOS_RED,
  },
})
