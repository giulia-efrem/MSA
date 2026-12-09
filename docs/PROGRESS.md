# Progress log

This is the diary of the work done on the `android-alarms` branch, following `FINISH-PLAN.md`.
Every entry says what changed, which checks passed and which decisions were made (and why).
The newest summary goes at the top once everything is finished.

---

## 2026-12-09 · Phase 0, step 1: branch and log files

- Created the branch `android-alarms` from `main` (commit `926fa26`). Nothing goes to `main`.
- Created `docs/PROGRESS.md` (this file) and `docs/GIULIA-TODO.md` (things only you can do).

## 2026-12-09 · Phase 0, step 2 and 3: server and EAS checks

- `.env` in the project root contains `EXPO_PUBLIC_API_URL=https://wakeup-alarm.onrender.com`.
- `https://wakeup-alarm.onrender.com/api/health` answered `{"ok":true,"database":true}` (HTTP 200).
  So Render and MongoDB Atlas are both working. Nothing to do for you here.
- `npx eas-cli@latest whoami` shows `giulia-efrem`. EAS is logged in, so the final cloud build can run.
- The GitHub CLI (`gh`) is **not installed**. That means I can't open the pull request myself;
  the steps to do it in the browser are in `docs/GIULIA-TODO.md`.
- Found: the root `.env` file was not in `.gitignore`. I added `.env` to `.gitignore` so it is never
  committed by accident. (The address is not secret, but a `.env` file usually holds per-laptop
  settings, and `.env.example` already shows teammates what to put in it.)

## 2026-12-09 · Phase 0, step 4: Android tooling on Windows

The laptop is an Intel i7-13700H (x86_64) with 16 GB RAM and Windows Hypervisor Platform already
working (because WSL is installed), so the emulator runs with hardware acceleration (`WHPX`).

What I installed, all inside your user folder (so **no Windows admin prompt was needed**):

- **Java 17** (Temurin 17.0.21, portable zip) in `%LOCALAPPDATA%\Programs\Temurin\jdk-17.0.21.1+2`.
  You already had Java 21 (`JAVA_HOME` points to it for the whole computer). Expo SDK 58 and
  React Native 0.88 recommend Java 17, so builds use Java 17. **Decision:** I did *not* change your
  global `JAVA_HOME`, so other Java programs you use (IntelliJ projects, MATLAB...) keep working
  exactly as before. Build commands set `JAVA_HOME` to Java 17 only for that one terminal
  (see `docs/ANDROID_TESTING.md`).
- **Android command-line tools** (sdkmanager, avdmanager) in `%LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest`.
- With `sdkmanager` (licenses accepted automatically): `platform-tools` 37.0.3 (adb), `emulator` 37.3.10,
  `platforms;android-37.0` (the Expo SDK 58 docs say React Native needs the Android 17 SDK, API 37),
  `build-tools;36.0.0` and the system image `system-images;android-35;google_apis;x86_64`.
  Anything else a build needs (for example the NDK) is downloaded automatically by Gradle.
- **Environment variables (saved for your user):** `ANDROID_HOME` = the SDK folder, and
  `platform-tools`, `emulator` and `cmdline-tools\latest\bin` were added to your user `PATH`.
  **Decision:** I used PowerShell's `[Environment]::SetEnvironmentVariable` instead of `setx`,
  because `setx PATH` can cut a long PATH at 1024 characters and mix the system PATH into yours.
  Same result (saved permanently), without that risk.
- Small surprise: this `sdkmanager` version passes package names through `cmd`, which splits them
  at `;`. Fixed by giving the list in a file (`--package_file`).
- **Emulator:** `Pixel_8_API_35` (Pixel 8 profile, Android 15, Google APIs, x86_64), 4 GB RAM,
  keyboard on. Started it, `adb devices` lists `emulator-5554 device`, and a screenshot of the home
  screen worked.

## 2026-12-09 · Phase 0, step 5: docs/ANDROID_TESTING.md

- Written: how to start the emulator, install an APK (drag and drop or `adb install -r`),
  build yourself, useful `adb` tricks, why never to use `force-stop` for tests, and how a teammate
  installs the shared APK on a real phone ("install unknown apps", Play Protect warning).

## 2026-12-09 · Phase 0 checks

- `npx tsc --noEmit`: passes. `npx expo lint`: passes. The first `expo lint` run set up ESLint by
  itself (it added `eslint` and `eslint-config-expo` to `package.json` and created
  `eslint.config.js`); these are kept because the plan runs lint after every step.
- Server checks come later (Phase 1 changes the server).

## 2026-12-09 · Phase 1, step 4.1: the alarm library and its configuration

- Installed with `npx expo install`: `react-native-alarm-scheduler` 1.1.1 (the newest, made for
  Expo SDK 57 and 58), `expo-dev-client`, `expo-localization` (12 or 24 hour time) and
  `expo-intent-launcher` (to open the battery settings).
- Read before coding: the library's README, its "for AI agents" page and `llms.txt`, the API
  reference, the Completion gating and Ring hold guides, the Android page, the type definitions in
  `node_modules`, and also its Android source code (to be sure how completing, repeating and
  rebooting really work).
- `app.json`: the library's config plugin with `alarmKitUsageDescription` ("Wake-Up Alarm schedules
  your alarms so they ring even when the app is closed.") for a future iPhone build.
- **Decision: `addUseExactAlarmPermission: true`.** Since Android 14, normal apps must ask the user
  to switch on "Alarms & reminders" in the settings. Apps whose main job is being an alarm clock may
  use `USE_EXACT_ALARM` instead, which Android grants automatically (Google Play allows this for
  alarm clocks). That's exactly this app, and it removes the most confusing setup step for
  teammates. The app still checks the permission and shows a fix button if it's ever missing.

**Android permissions added (one line each, in plain words):**

From the library's config plugin:
- `SCHEDULE_EXACT_ALARM`: ring at the exact minute (older way, Android 12 and 13).
- `USE_EXACT_ALARM`: ring at the exact minute, granted automatically to alarm clock apps.
- `POST_NOTIFICATIONS`: show the "alarm ringing" notification (asked during onboarding).
- `com.android.alarm.permission.SET_ALARM`: talk to the phone's own Clock app (not used by us).

From the library itself (merged into the app when it's built):
- `WAKE_LOCK`: keep the phone awake while the alarm rings.
- `VIBRATE`: vibrate while ringing.
- `RECEIVE_BOOT_COMPLETED`: put the alarms back after the phone restarts.
- `USE_FULL_SCREEN_INTENT`: show the ringing screen over the lock screen.
- `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_SPECIAL_USE`: keep ringing even if the app is closed.
- `DISABLE_KEYGUARD` and `TURN_SCREEN_ON`: wake the screen up and show above the lock screen.

## 2026-12-09 · Phase 1, steps 4.2 to 4.9: real alarms in the app

What changed, file by file:

- `src/lib/native-alarms.ts` (new): loads the library only in the Android app. **Note (the plan
  assumed something slightly different):** the SDK 58 docs say `Constants.executionEnvironment`
  is `"storeClient"` both in Expo Go *and* in development builds, so it can't tell them apart on its
  own. `IS_PREVIEW` is now true when the app is not on Android, or `isRunningInExpoGo()` (from the
  `expo` package) says it's Expo Go, or the native library is missing. Importing the library in
  Expo Go would crash, so it is loaded with a guarded `require` in this one file.
- `src/lib/alarm-service.ts` (rewritten, still the only file that talks to the alarm system):
  - `syncAlarms(alarms)` keeps a saved map "app alarm id → native id + fingerprint". It cancels
    deleted or switched-off alarms, schedules new or changed ones, and leaves unchanged ones alone,
    so calling it often is cheap. It also re-schedules an alarm that the phone lost (for example a
    one-time alarm whose time passed while the phone was off), so what the app shows as "on" is
    always really scheduled.
  - Every alarm uses completion gating: `alertActionMode: "openAppOnly"` (no stop button, the only
    button opens the app) and `maxRingDurationSeconds: 0` (never stops by itself).
    Only `completeNativeAlarmAsync` (our `completeAlarm`) ends it.
  - Title: the alarm's label or "Time to get up". Subtitle: "Task: Math" (or the real task).
  - Native ids: `alarm-<id>` for the alarm, `check-<id>` for the wake-up check, `test-<id>` for a
    test, so the app always knows what a ringing alarm is.
  - New functions: `holdRing`, `completeAlarm`, `getLaunchAlarm`, `scheduleTestAlarm`,
    `getAlarmPermissionState`, `requestAlarmPermissions`, `openPermissionSettings`,
    `openBatterySettings`, and the wake-up check helpers. `syncAlarms`, `stopRinging` and
    `scheduleWakeCheck` still exist and work as before in preview mode.
- `src/lib/weekdays.ts` (new): the app numbers days 0 = Sunday … 6 = Saturday, the library uses
  1 = Monday … 7 = Sunday. Only Sunday differs. Empty `days` = a one-time alarm at `nextRing()`.
- `src/lib/use-alarm-launch.ts` (new, used once in `_layout.tsx`): on every launch and every return
  to the foreground it reads the library's handoff and current alarm, then `router.replace`s to the
  ring screen (or the "Still up?" screen) and clears the handoff. If "Start the task" was pressed
  on Android's ringing screen, the task opens straight away.
- `src/lib/session.ts` (new): the "active ringing session" (alarm, start time, task, comebacks,
  phase) saved on the phone. If the app is killed mid-task, reopening goes straight back to it.
- `src/lib/use-ring.ts` (new) + `src/app/ring/[id].tsx`: on every bit of progress the ring screen
  calls `holdRing` for the task's `IDLE_SECONDS` (the phone's alarm goes quiet; if you stop, Android
  brings the ring back by itself, even if the app is dead). The on-screen countdown uses the time the
  library returns, so it matches. The in-app vibration only runs when no native alarm is ringing
  (Expo Go, or a backup), so it never rings twice. On finish: `completeAlarm`, `stopRinging`, then
  `scheduleWakeCheck`.
- **Never trapped** (`src/lib/task-fallback.ts`): Scan without a saved code or without camera
  permission, and Shake without a motion sensor, switch to Math automatically (with a short note).
  After 10 minutes of ringing, "Can’t do this task? Switch to Math" appears.
- **Wake-up check:** a real one-off alarm 5 minutes after the task. When it rings, the new
  `src/app/check/[id].tsx` asks "Still up?" with one easy sum. `WakeRecord` got
  `wakeCheck: "passed" | "missed"`. **Decision:** the check rings for at most 30 minutes; if nobody
  answers by then it stops and counts as missed (checked when the app opens). The server accepts
  `wakeCheck` (`server/src/models.ts`, validation in `server/src/index.ts`) and the stats now include
  `wakeChecks: { passed, missed }`, shown on "Your mornings" as "Wake-up checks passed: 4 of 5".
  The app only adds `|passed`/`|missed` to its "already sent" fingerprint when there is a check, so
  updating the app does not re-send every old wake-up.
- **Sound (4.6):** `scripts/make-chime.js` writes an original rising chime (three rising phrases of
  bell-like notes, each louder, 6.9 s, loops without a click) to `assets/sounds/wakeup-chime.wav`.
  The library plays bundled sounds only from Android's `res/raw` folder, which is generated, so a
  tiny config plugin (`plugins/with-alarm-sound.js`) copies the file there on every build.
- **Onboarding (4.7):** `src/app/onboarding.tsx`, 3 steps in the sunrise style: what the app does
  (task to stop, no snooze), permissions (alarms + notifications, then location), battery tip.
  Shown once (`onboarded` is saved with the other settings in `src/lib/settings.tsx`).
  The library's `requestPermissionsAsync` only handles exact alarms, so notifications (Android 13+)
  are asked with React Native's `PermissionsAndroid`.
- **Home banner (4.7):** in the Android app, if exact alarms, notifications or full-screen alarms
  are missing, a banner explains it with a "Fix it in settings" button that opens the right page.
- **Battery (4.7):** a button opens Android's battery optimization list (documented intent
  `IGNORE_BATTERY_OPTIMIZATION_SETTINGS` from `expo-intent-launcher`, no extra permission needed).
- **Testing support (4.9):** in the Android app "Test wake-up" schedules a real alarm 1 minute ahead
  and says "Lock your phone, it rings in 1 minute". In Expo Go it opens the ring screen as before.
  The home note in Expo Go now says "Preview: real alarms ring in the Android app."
- **12/24 hour:** `src/lib/clock.ts` reads the phone's setting with `expo-localization`;
  `displayTime`/`timeParts` show times that way. Saved data and the server keep "07:00".
- `npx expo prebuild` changed the `android` and `ios` npm scripts to native builds. I put the old
  ones back (the iPhone team uses Expo Go) and added `android:build` and `android:release`.
- Checks: `npx tsc --noEmit` passes, `npx expo lint` passes (the React Compiler rule
  "no setState directly in an effect" made me move the "alarm comes back" check into the
  1-second timer), `server: npm run typecheck` passes.

