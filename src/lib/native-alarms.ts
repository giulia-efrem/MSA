import { isRunningInExpoGo } from "expo"
import Constants, { ExecutionEnvironment } from "expo-constants"
import { Platform } from "react-native"
import type { AlarmScheduler } from "react-native-alarm-scheduler"

// Loads the native alarm library, but only where it can work.
//
// Real alarms need the library's native code, which exists only in our own Android app
// (a development or release build). Expo Go doesn't contain it, and importing the library
// there throws, so it's loaded here, carefully, and nowhere else.

export type NativeAlarms = typeof AlarmScheduler

// Expo Go reports the execution environment "storeClient". Development builds report the
// same value (see the expo-constants docs for SDK 58), so isRunningInExpoGo() makes the call.
export const IN_EXPO_GO =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient && isRunningInExpoGo()

function load(): NativeAlarms | null {
  // iPhone stays a preview, and Expo Go can't ring real alarms.
  if (Platform.OS !== "android" || IN_EXPO_GO) return null
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("react-native-alarm-scheduler").default as NativeAlarms
  } catch (error) {
    console.warn("[alarms] the native alarm library is missing, using preview mode", error)
    return null
  }
}

const nativeAlarms = load()

// True in Expo Go and on iPhone: nothing rings on its own, "Test wake-up" opens the ring
// screen straight away. False in the Android app, where alarms are real.
export const IS_PREVIEW = nativeAlarms === null

export function getNativeAlarms(): NativeAlarms | null {
  return nativeAlarms
}
