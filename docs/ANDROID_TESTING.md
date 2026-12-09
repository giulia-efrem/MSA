# Testing on Android

Wake-Up Alarm rings for real only in the **Android app** (not in Expo Go). This page explains how to
try it on the emulator on your laptop and on a real Android phone.

## What is already installed on the laptop

Everything was installed into your user folder, so no administrator rights were needed:

| What | Where |
| --- | --- |
| Android SDK (adb, emulator, platform, build tools) | `C:\Users\Giulia\AppData\Local\Android\Sdk` |
| Java 17 (needed to build the app) | `C:\Users\Giulia\AppData\Local\Programs\Temurin\jdk-17.0.21.1+2` |
| The emulator, called `Pixel_8_API_35` | a Pixel 8 with Android 15 |

`ANDROID_HOME` points to the SDK, and `platform-tools`, `emulator` and `cmdline-tools\latest\bin`
are on your `PATH`. **Open a new terminal** once so it sees these settings.

## Start the emulator

In a new PowerShell terminal:

```powershell
emulator -avd Pixel_8_API_35
```

A phone window opens. The first start takes a minute or two. Leave the terminal open while you use it.
To check it's connected: `adb devices` should list `emulator-5554  device`.

To turn it off, close the window (or run `adb emu kill`).

## Install an APK on the emulator

An APK is the Android app file (like an `.exe` for Windows).

- **Easiest:** drag the `.apk` file from File Explorer and drop it onto the emulator window.
  Wait a few seconds, then find "Wake-Up Alarm" in the app list (swipe up on the home screen).
- **From the terminal:** `adb install -r path\to\wake-up-alarm.apk`
  (`-r` means "replace": it updates the app and keeps its alarms).

## Build the app yourself on the laptop (optional)

You don't need this to test: the shared APK is enough. But if you change the code and want to see it
on the emulator:

```powershell
$env:JAVA_HOME = "$env:LOCALAPPDATA\Programs\Temurin\jdk-17.0.21.1+2"
npx expo run:android
```

The first build takes 10 to 20 minutes (it downloads a lot), later builds are much faster.
`JAVA_HOME` is set only for that terminal on purpose, so your other Java programs keep using Java 21.
`run:android` also starts the development server. Later, to just start the server for the
development build that's already installed, use `npm run start:dev` (plain `npm start` is for
Expo Go).

For a build without the development server (closer to what teammates get):
`npx expo run:android --variant release`. That builds for every kind of phone processor, so it takes
longer. For the emulator only, this is quicker (from the `android` folder that the first build made):

```powershell
cd android
.\gradlew app:assembleRelease "-PreactNativeArchitectures=x86_64"
adb install -r app\build\outputs\apk\release\app-release.apk
```

**If a build fails with `ninja: error: mkdir(...): No such file or directory`:** that's Windows'
260-character limit on file paths. Long paths are switched on in Windows, but the `ninja.exe` that
comes with CMake 3.22.1 in the Android SDK is too old to use them. It was replaced with ninja 1.12.1
(from github.com/ninja-build/ninja/releases) in
`C:\Users\Giulia\AppData\Local\Android\Sdk\cmake\3.22.1\bin\` (the old one is saved next to it as
`ninja-1.10.2-original.exe`). If the SDK's CMake is ever reinstalled, do that swap again.

## Useful emulator tricks

| What | How |
| --- | --- |
| Screenshot | `adb exec-out screencap -p > shot.png` |
| Turn the screen off (like locking the phone) | `adb shell input keyevent KEYCODE_POWER` |
| Go to the home screen | `adb shell input keyevent KEYCODE_HOME` |
| Close the app like Android does in the background | `adb shell am kill com.giuliaefrem.wakeupalarm` |
| Restart the phone | `adb reboot` |
| See scheduled alarms | `adb shell dumpsys alarm \| findstr wakeupalarm` |
| Fake a shake | `adb emu sensor set acceleration 25:25:25` then `adb emu sensor set acceleration 0:9.8:0` |

**Never use `adb shell am force-stop` to "close" the app for a test.** Force stop is the same as
"Force stop" in Android settings: Android then cancels all the app's alarms on purpose, until the app
is opened again. Normal people never do this by accident, so it is not a real-life situation.

## Install the app on a real Android phone (teammates)

1. Open the install link (from `docs/GIULIA-TODO.md` or `README.md`) on the phone, or scan its QR code.
2. Download the APK and tap it.
3. Android asks to **allow installing unknown apps** for your browser (Chrome, Files...).
   Tap **Settings**, switch on **Allow from this source**, go back and tap **Install**.
4. If Google Play Protect warns that it doesn't know the app, tap **More details** and then
   **Install anyway**. It warns because the app isn't from the Play Store, not because something is wrong.
5. Open the app and follow the 3 welcome screens. Say **yes** to alarms and notifications,
   otherwise the alarm can't ring.

A newer APK installs **over** the old one (same steps). Alarms and history are kept.

### Phones that kill alarms

Some brands (Samsung, Xiaomi, Oppo, Vivo, Huawei, OnePlus) save battery very aggressively and can
delay or block alarms. In the app, open **Settings → Battery tip** and allow the app to run without
battery restrictions. The site [dontkillmyapp.com](https://dontkillmyapp.com) has steps for each brand.
