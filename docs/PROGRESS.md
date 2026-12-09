# Progress log

This is the diary of the work done on the `android-alarms` branch, following `FINISH-PLAN.md`.
Every entry says what changed, which checks passed and which decisions were made (and why).
The newest summary goes at the top once everything is finished.

---

## Final summary (2026-12-09)

**Where it stands:** everything in `FINISH-PLAN.md` that can be done from the laptop is done, on
the branch `android-alarms` (pushed to GitHub). The rest needs you and a real phone, in order:
open the pull request, share the APK, the real-phone test, merge, update the online server. All
of it is in `docs/GIULIA-TODO.md`.

### What works

- **Real alarms on Android.** They ring at the exact minute with the app closed and the screen
  off, full screen over the lock screen, with no stop or snooze button. Only finishing the task
  stops them. While you solve it the alarm is quiet; stop for 30 seconds and it comes back. The
  back button does nothing on the ringing and task screens.
- **Repeating and one-time alarms.** A repeating alarm moves to its next day after ringing; a
  one-time alarm switches itself off.
- **"Still up?" check** 5 minutes after the task: one easy sum. If two alarms ring at the same
  time, the one that was interrupted rings again right after the other is finished.
- **After a restart** the alarms are put back without opening the app.
- **Tasks the phone can't do become Math** (Scan without a camera, camera permission or a
  registered code; Shake without a motion sensor), plus a "Switch to Math" button.
- **Onboarding** (3 steps), a **banner when a permission is missing** with a button that fixes it,
  a battery tip, **Settings** (default task and difficulty, vibration, delete my data, privacy,
  version, credits).
- **Offline:** alarms ring and wake-ups are kept on the phone, then sent when the internet is back.
- **Privacy:** each phone has its own random key and can only read and change its own data.
- **The notification button works** when the phone is in use (fixed in the alarm library, see
  the entry "Fix: the button on the alarm notification did nothing").
- New **icon and splash**, EAS build profiles, an APK to share, TalkBack labels everywhere.
- **Expo Go** still works as a preview (iPhone and Android): every screen, and "Test wake-up".

### How it was tested

- **Automatic checks, all passing:** 71 app tests (Jest), 22 server tests, `npx tsc --noEmit`,
  `npx expo lint`, `npx expo-doctor` (20/20), server typecheck and build.
  GitHub Actions on the last code push: both jobs green
  ([run 48303804026](https://github.com/giulia-efrem/MSA/actions/runs/48303804026)), including
  `npm ci` applying the library patch on a clean machine.
- **On the Android emulator** (Pixel 8, Android 15) with the release app: every item above, with
  screenshots in `docs/screenshots/` (01 to 21). The details are in the entries below, especially
  "tests on the emulator", "Re-test on the emulator with the final build" and "Fix: the button on
  the alarm notification".
- **Not done by me:** installing the cloud-built APK on a phone that never had the app. The
  cloud build with all fixes was still waiting in Expo's queue at the end, and the emulator had
  been stopped (see the last entry). Step 4 of `GIULIA-TODO.md` covers it.

### Known limits

- **Not yet tested on a real phone.** The emulator can't show the phone maker's battery saver.
  Samsung, Xiaomi, Oppo, Huawei and others can delay or stop alarms of apps that aren't set to
  "Unrestricted". The app explains how to fix it (welcome screens and Settings), but can't change
  it by itself. The real-phone test in `GIULIA-TODO.md` checks this.
- **iPhone:** only the Expo Go preview; alarms don't ring there on their own (the plan's choice).
  I couldn't test on an iPhone from Windows.
- **The online server must be updated after merging.** Until then, "Still up?" results are not
  saved (wake-ups are).
- **The alarm library has a small patch** (`patches/`). If someone updates
  `react-native-alarm-scheduler`, check whether the patch is still needed.
- Only one alarm can ring at a time (a library limit). If two are due together, the second
  rings right after the first is finished.
- Small things: after an interrupted alarm rings again, "Done in" counts from the second ring;
  "Test wake-up" counts as a morning in the stats (as before); the free Render server can take up
  to a minute to wake up.
- `npm audit` warnings: in the app folder they are in developer tools (ESLint, the Expo CLI,
  Metro), not in the app on the phone. In `server/`, mongoose has a warning that doesn't affect
  how our server uses it. `npm audit fix` was not run (the plan forbids it).

### Definition of done (plan section 9)

| Item | Status |
| --- | --- |
| Rings with the screen off and the app closed | ✅ emulator; real phone: Giulia's test |
| Can't be stopped without the task; stopping halfway brings it back | ✅ |
| Repeating alarms on the right days; one-time alarms switch off | ✅ tests + emulator |
| Wake-up check rings 5 minutes later | ✅ |
| Alarms survive a restart | ✅ emulator (`adb reboot`) |
| Impossible tasks fall back to Math | ✅ tests |
| Onboarding and permission screens; denied permission shows a clear fix | ✅ |
| Offline: alarms ring, wake-ups sync later | ✅ emulator |
| Two phones see only their own data | ✅ server tests |
| EAS APK installs on a device that never had the app | ⏳ Giulia's real-phone test (step 4) |
| Expo Go works on iPhone and Android | ✅ Android emulator; iPhone: Giulia's test |
| All checks and CI green | ✅ |
| All docs written | ✅ README, ANDROID_TESTING, PRIVACY, PROGRESS, GIULIA-TODO |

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


## 2026-12-09 · Server tests (plan section 7, done early because Phase 1 changed the server)

- `server/src/index.ts` was split: the routes now live in `server/src/app.ts` as `createApp()`,
  and `index.ts` only loads `.env`, connects to the database and starts listening. That way the tests
  can start the server in memory without a real database or a real port. The `.env` loading moved
  into `loadEnvFile()` in `server/src/db.ts`; the database address is read only when connecting.
  (I never opened or printed `server/.env`.)
- `server/test/api.test.ts` and `server/test/stats.test.ts`: 22 tests with Node's own test runner,
  `supertest` (sends requests to the app) and `mongodb-memory-server` (a throwaway MongoDB that
  lives in memory during the test). They cover registering a phone, wrong or missing keys, saving
  and updating wake-ups, invalid data being refused, the new `wakeCheck` field, the stats and
  "Delete my data". Run them with `npm test` in `server/`.
- `npm audit` in `server/` reports one "high" item: two advisories for mongoose 9.12.1, about
  `sanitizeFilter` and `sanitizeProjection` being bypassable. **Not run:** `npm audit fix` (the plan
  forbids it in any form). **Why it doesn't affect us:** our server never builds a database filter
  or projection from what a phone sends. Every filter uses the `deviceId` that the server itself
  found from the key, and the only `select` is a fixed text in our code. If the team wants the
  warning gone, `npm install mongoose@9.13.3` in `server/` is the fix, then `npm test`.
- `tsconfig.json` and `eslint.config.js` now skip `server/` (it has its own checks) and the
  generated `android/` and `ios/` folders, so `npx tsc --noEmit` and `npx expo lint` only look at
  the app.

## 2026-12-09 · Phase 1, step 4.10: building the app on Windows

- The first release build stopped with
  `ninja: error: mkdir(CMakeFiles/reanimated.dir/C_/Users/.../rnreanimated): No such file or directory`.
  Cause: the native parts are built in folders with very long paths. Windows' long-path setting was
  already on, but the `ninja.exe` that comes with CMake 3.22.1 in the Android SDK (ninja 1.10.2) is
  too old to use it. **Fix:** replaced it with ninja 1.12.1 from the official GitHub release, and
  kept the old one next to it as `ninja-1.10.2-original.exe`. The build then worked. This is
  written in `docs/ANDROID_TESTING.md` in case the SDK is ever reinstalled.
- `npx expo run:android --variant release` builds for all four phone processor types. For the
  emulator alone `gradlew app:assembleRelease -PreactNativeArchitectures=x86_64` (in `android/`) is
  much quicker; also in `docs/ANDROID_TESTING.md`. The release APK is signed with the debug key,
  which is fine for testing (the EAS build signs it properly).

## 2026-12-09 · Phase 1, step 4.10: tests on the emulator (Pixel 8, Android 15)

All on the release build, with real `adb` commands. To close the app I used `am kill` (what
Android does to a background app), never `force-stop` (that also cancels all alarms, which a real
phone never does). The screen was turned off with the power key.

| What I tested | Result |
| --- | --- |
| Alarm is really scheduled | `dumpsys alarm` lists exact `RTC_WAKEUP` alarms for the app, allowed by `policy_permission` (that's `USE_EXACT_ALARM`). |
| "Test wake-up" with the app killed and the screen off | Rang on the second. The screen turned on and Android's full-screen ringing page showed "Time to get up / Task: Math" with only a "Start the task" button (no stop, no snooze). The alarm sound played as an *alarm* (`USAGE_ALARM`). |
| "Start the task" | Opened the app straight on the task. The ring went quiet while I was solving. |
| Stop interacting for longer than the hold | After 30 s with no answer the alarm rang again and the app said "You stopped, so the alarm is back." |
| Finishing the task | "You're up · Done in 2 min 15 s". The ringing service and the sound stopped, and the wake-up check was scheduled 5 minutes later. |
| Wake-up check, app killed, screen off | Rang on time with "Still up? / One quick question to prove you're up / Answer". The app showed one easy sum; after answering: "Still up. Nice." and nothing was ringing any more. |
| Restart the phone (`adb reboot`) with an alarm 3 minutes ahead | After the restart both alarms were back in `dumpsys alarm` without opening the app, and the alarm rang on time with the screen off. |
| Android's Back button on the ring and task screens | Ignored: the ring screen stays. |
| Repeating alarm after it rang | Moved to the same time the next day. |

Two problems found and fixed while testing:

1. **Location was asked at the wrong moment.** The home screen (and even the ring screen) asked
   for location the first time they needed sunrise times, so the Android pop-up appeared on the
   very first launch and over a ringing alarm. Now `src/lib/location.ts` only *checks* the
   permission; it is asked only on the onboarding's permissions step, when you tap "Allow". After
   you allow it the location is looked up again (`lookUpCoordsAgain`).
2. **Onboarding said "Notifications are off · Open settings" before ever asking.** On Android 13+
   notifications start as "not allowed yet", which looked the same as "refused". Now the step shows
   an "Allow" button (Android's own pop-up) until it has asked once, and only after a refusal sends
   you to the settings. The home banner does the same: its button says "Allow notifications" and
   shows the pop-up first, then the settings only if that didn't help.

## 2026-12-09 · Phase 1 fix: two alarms ringing at the same time

Found on the emulator: a one-time Shake alarm at 13:41:00 and a "Still up?" check from an
earlier alarm at 13:41:29. Both started ringing, the check took over the screen, and after I
answered the check **nothing rang any more**, although the Shake alarm's task was never done.

Why: the alarm library rings one alarm at a time. A second alarm replaces the first one, and
finishing the second stops the ringing completely. The first alarm is not finished, it's just
forgotten (the library still lists it as "ringing").

Fix (`completeAlarm` in `src/lib/alarm-service.ts`, which every "finished" goes through): after
finishing an alarm, the app looks at the library's list of rings, and any other alarm of ours that
is still marked "ringing" rings again 2 seconds later (the library's own backup ring,
`scheduleNativeAlarmBackupAsync`). Two limits so old things stay quiet: a check that already rang
its 30 minutes is over, and an alarm that started more than 2 hours ago is not brought back.
Two new tests in `src/__tests__/alarm-service.test.ts` cover this.

## 2026-12-09 · Phase 2: polish

- **Home:** a "Next alarm" label (alarm icon, sunrise orange) above the big time, and "Rings
  tomorrow, in 17 h 40 min" right under it. Times follow the phone's 12/24-hour setting everywhere
  (home, alarm list, editor, ring screen, "Your mornings", sunrise and sunset), with a smaller
  "AM"/"PM" next to the number. The Android time picker follows the same setting. Saved data and
  the server still use "07:00".
- **Settings screen** (`src/app/settings.tsx`, gear button on the home screen):
  - New alarms: default task and default difficulty (the editor starts with these).
  - Ringing: "Vibrate" on/off (real alarms are rescheduled with or without vibration) and the
    battery tip with "Open battery settings".
  - Your data: "Privacy" (opens the new in-app privacy page `src/app/privacy.tsx`, same text as
    `docs/PRIVACY.md`) and "Delete my data from the server" (asks first, then calls
    `deleteMyData()`; your mornings stay on the phone but are never sent again).
  - About: app version, which edition is running (Expo Go preview / Android app) and the
    Open-Meteo credit (CC BY 4.0, required by their licence).
- **Accessibility:**
  - Every button now has a real label and says when it's disabled.
  - Each alarm row is read as one sentence ("Alarm at 7:00 AM, Lecture, weekdays, task Math,
    on"), with "activate" (edit) and "toggle" (on/off) actions, so TalkBack users don't have to
    find the small switch.
  - The task picker says which task is selected.
  - Math reads the sum in words ("What is 23 plus 5?"), announces "Not quite. Try again." and
    "Correct. Sum 2 of 3".
  - Memory names the tiles ("Top left", "Middle", …) and announces each lit tile.
  - Shake announces progress every 10 shakes.
  - The countdown and "the alarm is back" messages are live regions, so they are read out
    when they change.
  - Back buttons and other small targets are at least 44 × 44.
  - Faded (see-through) text was removed where it made contrast too low; the soft grey used
    for small text passes WCAG AA on every background.
- **Ring screen:** Android's Back button does nothing while an alarm rings or during the task
  (checked on the emulator); the in-app vibration follows the Vibrate setting.
- `src/components/screen-header.tsx`: one shared header with a 44 px back button for Settings and
  Privacy.

## 2026-12-09 · Phase 4: app tests

- Installed with `npx expo install … -- --save-dev`: `jest-expo` (Expo's Jest setup for SDK 58),
  `jest`, `@types/jest` and `@testing-library/react-native` (renders screens in a test and taps
  buttons). Run them with `npm test`.
- `package.json` has the Jest settings; `jest.setup.js` swaps AsyncStorage for an in-memory one;
  `jest.global-setup.js` fixes the time zone to Europe/Bucharest (it has summer time), so date
  tests give the same answer on every laptop and on GitHub.
- 63 tests in `src/__tests__/`:
  - `time.test.ts`: next ring time (weekdays, one-time, crossing midnight and the new year,
    summer-time changes), 12/24-hour display, the "rings in …" countdown and the streak.
  - `weekdays-score-messages.test.ts`: the weekday numbering for the library (Sunday = 7), sleep
    grades and the wake-up messages.
  - `alarm-service.test.ts`: what gets scheduled on a pretend phone (repeating, one-time, no stop
    button, no time limit, unchanged alarms left alone, lost alarms put back, scan without a code
    falls back to Math, the 30-minute check, preview mode in Expo Go and on iPhone, and the new
    "interrupted alarm rings again").
  - `api.test.ts`: the server client against a pretend server (getting a key once, a forgotten key
    (401) gets a new one, batches of 50, a failed batch is sent next time, "Delete my data").
  - `onboarding.test.tsx`: the three welcome steps, and location is asked only when "Allow" is
    tapped.
  - `task-fallback.test.ts` (added later, 8 tests, so 71 in total): Scan without a code, without
    camera permission or without a camera becomes Math; Shake without a motion sensor becomes
    Math; possible tasks stay as they are.
- Things that needed sorting out (for whoever touches the tests next):
  - TypeScript 6 no longer loads `@types/…` packages by itself, so `tsconfig.json` lists
    `"types": ["jest"]`.
  - Expo installs its own `fetch` when its modules load, so the API test replaces `fetch` after
    loading `api.ts`.
  - A mock made with `jest.doMock` survives `jest.resetModules()`, so the preview-mode tests call
    `jest.dontMock` first.
  - Testing Library 14 wants `await render(…)` and `await fireEvent.press(…)`.
  - ESLint allows `require()` only in test files (tests load a fresh copy of a file after swapping
    its imports).

## 2026-12-09 · Phase 4: GitHub Actions and README

- `.github/workflows/ci.yml` runs on every push and pull request, in two parallel jobs:
  - **App:** `npm ci`, `npx tsc --noEmit`, `npx expo lint`, `npm test`. (ESLint also looks at
    the server's source files, so the server's packages are installed too, without running
    their install scripts.)
  - **Server:** `npm ci`, `npm run typecheck`, `npm run build`, `npm test` (the tests download a
    temporary MongoDB by themselves).
  - Read-only permissions; a newer push cancels the older run on the same branch.
- Checked that a fresh checkout typechecks: `.expo/types` and `expo-env.d.ts` are not in git
  (they are made by `expo start`), and `npx tsc --noEmit` still passes without them.
- `README.md` rewritten for the team: what the app does, "real alarms only on Android, iPhone is
  the Expo Go preview", how to install the APK, run in Expo Go, build, the server and its routes,
  all checks, the folder structure, privacy and credits.

## 2026-12-09 · End-of-phase checks and Expo package updates

- `npx expo-doctor` said 21 packages were behind the versions Expo SDK 58 expects now (for
  example `expo` 58.0.19 → 58.1.2, `react-native` 0.88.0 → 0.88.1, `expo-router` 58.0.26 →
  58.0.35). All are small updates inside SDK 58. Fixed with `npx expo install --fix` (the
  command Expo recommends). It also added the config plugins of `expo-image`, `expo-status-bar`
  and `expo-web-browser` to `app.json`. After that: `expo-doctor` 20/20 checks passed,
  `tsc`, lint and the 63 app tests pass. The native app was rebuilt with the new versions.
- Server: `npm run typecheck`, `npm run build` and `npm test` (22 tests) pass.
- `npm audit` in the app folder lists 26 warnings (1 critical, 2 high). **Not run:**
  `npm audit fix`. The critical/high ones are `cross-spawn`, `ws` and `zod` inside ESLint, the
  Expo command-line tools and Metro: programs that run on the laptop while developing, not code
  that is inside the app on the phone. They go away when Expo and ESLint ship updates.
- `npx expo prebuild` again rewrote the `android`/`ios` scripts in `package.json`; I put them back
  each time (same as in Phase 1).

## 2026-12-09 · Phase 3: icon, splash and EAS project

- (Done earlier, commit `2818213`) `scripts/make-icon.mjs` draws the icon as SVG (a warm sun
  rising between two dark purple hills on the night colour) and renders all PNGs with resvg:
  the app icon, Android's adaptive icon layers (foreground, background and the monochrome one
  for themed icons), the splash picture and the web favicon. `eas.json` has the `development`,
  `preview` (APK to share) and `production` profiles, each with the server address.
- `app.json`: the iPhone icon still pointed to Expo's template icon (`assets/expo.icon`), so it
  now uses the new `icon.png` too. The splash picture was shown 76 dp wide, which made the
  sun tiny; it's now 200 dp (Expo's usual size).
- `npx eas-cli@latest init --account giulia-efrem --non-interactive --force` created the project
  **@giulia-efrem/alarmApp** on expo.dev and added `owner` and `extra.eas.projectId` to
  `app.json`. It also copied some settings that plugins already add (permissions, an empty
  iPhone `infoPlist`, a router option) into `app.json`; I removed those copies so the plugins
  stay the only source (a fixed permission list in `app.json` could hide later plugin changes).

## 2026-12-09 · Expo Go stays the default for `npm start`

Found while checking "Expo Go must still work on iPhone": because `expo-dev-client` is now
installed (for the development build), plain `expo start` makes a QR code for a *development
build* instead of Expo Go (checked in the Expo CLI's code: it switches automatically when it sees
`expo-dev-client` in `package.json`). An iPhone scanning that QR code couldn't open the app.
Fix: the `start`, `android` and `ios` scripts now pass `--go`, and `npm run start:dev` starts the
server for the development build. `README.md` and `docs/ANDROID_TESTING.md` say which to use.

## 2026-12-09 · Re-test on the emulator with the final build (Phases 1 to 3)

Release build with the updated Expo packages, the new icon and the two-alarms fix.
Screenshots are in `docs/screenshots/` (numbered in the order below).

| What I tested | Result |
| --- | --- |
| App icon and splash | The sunrise icon shows in the app list; the splash shows the sun over the hills on the night colour (18, 19). |
| Two alarms at once (the bug from before) | A one-time Shake alarm at 14:02:00 and a Math test at 14:02:10. The Math test took over; after finishing it, the Shake alarm **rang again by itself 2 seconds later** with its own task (11). |
| Shake task | Shaking with the emulator's motion sensor (`adb emu sensor set acceleration`) fills the counter (12); at 40 of 40 the alarm stopped. |
| One-time alarm switches off | After the Shake alarm was finished, its switch on the home screen was off and Android had no alarm left for it. |
| Two "Still up?" checks at once | Same as above: answering the first one brought the second one back, then it stopped too. |
| Offline | With Wi-Fi and mobile data off, both checks rang, and a test alarm rang and was finished. "Your mornings" said "Check your internet connection and try again. Your wake-ups are safe on this phone in the meantime." (13). After switching the internet back on and tapping "Try again", the wake-up made offline was on the server. |
| Notifications switched off | The home banner "Your alarms may not ring · Notifications are off for this app." with "Allow notifications" (14). The button showed Android's own pop-up; after "Allow" the banner disappeared. |
| Settings and Privacy | All sections show; version "1.0.0 · Android app"; Open-Meteo credit (15, 16, 17). |

Small things fixed after this round:

- TalkBack read icon codes (like "") on the streak row of the home screen, on the
  "Privacy" row in Settings and on the wake-up check count in "Your mornings", because those rows
  had no label of their own. They now have one ("1 morning in a row, sleep 8 out of 10 lately").
  Every pressable thing in the app now either has a label or only contains text.
- Two text buttons in the alarm editor ("Replace" and "Cancel" in the code scanner) now say they
  are buttons.

Two small things noticed, not changed:

- After an interrupted alarm rings again, "Done in …" counts from when it rang again, not
  from the first ring. Harmless, and only in this rare case.
- The online server still runs the code from `main`, which doesn't know about the wake-up check yet.
  It saves the wake-ups but ignores the check result, so "Your mornings" doesn't show "Wake-up
  checks passed" until the new server code is deployed (it's on this branch, and goes live when the
  pull request is merged and Render deploys `main`). Checks answered before that are not counted.

## 2026-12-09 · Fix: the button on the alarm notification did nothing (phone unlocked)

**What I found.** When an alarm rings while the phone is unlocked and you are using another app,
Android doesn't show the full ringing screen. It shows a notification at the top with a button
("Start the task", or "Answer" for the wake-up check). On the emulator, tapping that button
**did nothing**. The log said: `Indirect notification activity start (trampoline) ... blocked`.

**Why.** The alarm library (`react-native-alarm-scheduler` 1.1.1, the newest version) makes the
button start a background service, and the service then tries to open the app. Android 12 and newer
block that on purpose (it's called a "notification trampoline"). Tapping the notification itself
worked, because that opens the ringing screen directly. This matters most for the "Still up?"
check, because 5 minutes after waking up you're often already using your phone.

**The fix.** I changed one line in the library so the button opens the ringing screen directly,
the same as tapping the notification. The change is saved in
`patches/react-native-alarm-scheduler+1.1.1.patch`, and `patch-package` (new dev dependency, run
by the `postinstall` script) applies it after every `npm install`, so it's also used by GitHub
Actions and EAS Build. Nothing in `android/` was edited by hand.

**Tested on the emulator.** With the Android Settings app open, a test alarm rang as a notification
at the top. Tapping "Start the task" opened the ringing screen (nothing blocked in the log), then
the task, and finishing it stopped the alarm ("Done in 40 s").

## 2026-12-09 · Expo Go still works (Android emulator)

`npm start` (`expo start --go`) and opening the project in Expo Go on the emulator:

- The welcome screens show. The permission step says "Real alarms ring in the Android app. Here
  you can try everything with Test wake-up."
- Small fix: the battery tip said "open the battery settings", but Expo Go has no button for it.
  In the preview it now says "When you use the Android app, let it run without battery limits…".
- Home shows the preview note (screenshot 20). "Test wake-up" opens the ringing screen; stopping
  halfway brought the alarm back ("You stopped, so the alarm is back."); finishing showed
  "You're up" and "In the Android app, a wake-up check rings at 2:37 PM." (screenshot 21).

I can't run Expo Go on an iPhone from this laptop; that's in Giulia's to-do list (real-phone test).

## 2026-12-09 · Cloud build (EAS), CI and the end

- **First cloud build** (made before the last fixes): finished.
  [Build page](https://expo.dev/accounts/giulia-efrem/projects/alarmApp/builds/422765d1-39a3-48cc-87bd-dc3f578e094d). It works, but its notification button still has the bug fixed today.
- **Second cloud build**, from commit `93f5816`, with all fixes:
  [build page](https://expo.dev/accounts/giulia-efrem/projects/alarmApp/builds/a6f2abed-afee-4899-b330-d519e1fe4c55). Expo's free plan puts builds in a queue; when I finished it was still
  waiting there. This is the link in `GIULIA-TODO.md` and the README. When the build is done,
  the page shows an **Install** button. EAS keeps the download for about two weeks; after that,
  make a new one with `npx eas-cli@latest build -p android --profile preview`.
- **GitHub Actions** on the pushed code: both jobs green
  ([run 48303804026](https://github.com/giulia-efrem/MSA/actions/runs/48303804026)). That run
  also proves that `npm ci` applies the library patch by itself on a clean machine.
- **End checks** (all passing): `npx tsc --noEmit`, `npx expo lint`, 71 app tests,
  `npx expo-doctor` 20/20, and in `server/`: typecheck, build, 22 tests.
- **Stopped early:** near the end, the laptop ran low on memory and Claude Code stopped the
  emulator and the two background waits (for the cloud build and for CI). The cloud build and CI
  kept running on their servers, and I checked their results once afterwards. I didn't restart
  the emulator, so the test "install the cloud APK on a phone that never had the app" wasn't done
  here. The real-phone test does it.

