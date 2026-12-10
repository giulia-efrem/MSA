# Progress log

This is the diary of the work done on the `android-alarms` branch, following `FINISH-PLAN.md`.
Every entry says what changed, which checks passed and which decisions were made (and why).
The newest summary goes at the top once everything is finished.

---

## Latest summary (2026-12-09, after your Android test)

You tested the Android app and asked for changes. All of them are done, tested on the emulator
and pushed to `android-alarms`. (Your second message, with points 5 and 6, never reached me; I
did them from your short description. If it asked for more, please send it again.)

1. **Loud until the task is done.** The alarm no longer goes quiet while you solve the task: it
   rings at full volume and vibrates until the task (or the "Still up?" sum) is finished. If you
   stop for too long (30 s for Math), you start the task over. Every text says so now, for
   example "Keep going. If you stop for 29 s, you start over."
2. **The lock-screen ringing screen looks like the app:** the morning sky, a sun rising behind
   dark hills, the big time and "Time to get up" in Sora, and an orange **Start the task**
   button. The same for "Still up?" with an **Answer** button. It still does everything it did.
3. **The pink line on the home screen is gone.** Android made the landscape drawing 1 pixel too
   small, so the pink sky behind it showed. The drawing now reaches 1 dp past the edges.
4. **"Test wake-up" rings after 15 seconds** ("Lock your phone now, it rings in 15 seconds.").
5. **The time wheel on Android.** The alarm editor shows the same wheel as the iPhone (hour,
   minutes, AM/PM) instead of "Tap to change the time" and Android's round clock.
6. **Android looks like the iPhone version.** Dialogs are the iPhone's dark ones (blue buttons,
   Cancel on the left, Delete in red), the switches and the loading spinner are the iPhone's,
   the editor and "Register a code" are sheets, screens slide in from the right, and the text
   cursor and pull-to-refresh use the app's colors. The iPhone keeps its own versions.
7. **Extra, found while testing:** "Start the task" on the lock screen now always opens the
   sums: also when the app was still open in the background, and also when the phone fails to
   save. TalkBack can no longer reach the home screen behind the editor sheet.

The emulator is set to Bucharest, so sunrise (7:39 AM) and sunset (4:35 PM) are right.
All checks pass (87 app tests, 22 server tests, types, lint). Screenshots 22 to 35 are in
`docs/screenshots/`. APK of the new cloud build: [build page](https://expo.dev/accounts/giulia-efrem/projects/alarmApp/builds/20a4d505-91f8-429b-b234-885ec48fcd8a)
(finished at 19:57, made from commit `5a35c2b`, which has all the changes above). The details
are in the last two entries of this file. What's left for you is in
`docs/GIULIA-TODO.md`.

## Summary of the first round (2026-12-09)

This is the summary written before your Android test. One thing in it changed since: the alarm
no longer goes quiet during the task (see the summary above).

**Where it stands:** everything in `FINISH-PLAN.md` that can be done from the laptop is done, on
the branch `android-alarms` (pushed to GitHub). The rest needs you and a real phone, in order:
open the pull request, share the APK, the real-phone test, merge, update the online server. All
of it is in `docs/GIULIA-TODO.md`.

### What works

- **Real alarms on Android.** They ring at the exact minute with the app closed and the screen
  off, full screen over the lock screen, with no stop or snooze button. Only finishing the task
  stops them. It keeps ringing loud while you solve it; stop for 30 seconds and you start over.
  The back button does nothing on the ringing and task screens.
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
| Can't be stopped without the task; stopping halfway means starting over | ✅ |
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

## 2026-12-09 · After Giulia's Android test: 4 fixes

Giulia tested the Android app and asked for four changes. All on `android-alarms`.

### 1. The alarm keeps ringing loud during the task

**Before:** while you did the task, the app asked the alarm library to "hold" the ring
(`holdRing()` with volume 0 and no vibration). The alarm went quiet and only came back if you
stopped for 30 seconds.

**Now:** the alarm rings at full volume and vibrates the whole time, from the first second until
the task (or the "Still up?" sum) is finished. Nothing quiets it any more.

- `src/lib/alarm-service.ts`: `holdRing()` is gone. `isNativeRinging` and `getLaunchAlarm` only
  look for the "alerting" state (the "held" state can't happen any more).
- `src/lib/use-ring.ts`: the "start over" rule stays, but it's now a simple timer in the app:
  every bit of progress gives you the task's full time again (`IDLE_SECONDS`: 30 s for Math and
  Memory, 20 s for Shake, 2 min for Scan). If it runs out, you're back on the ringing screen and
  start the task over. In Expo Go (no real alarm) the app's own vibration now also keeps going
  during the task, like the real alarm.
- `src/app/check/[id].tsx`: the "Still up?" check no longer holds the ring for 60 s.
- Texts changed:
  - task screen: "The alarm comes back in 29 s if you stop." → "Keep going. If you stop for 29 s,
    you start over."
  - ringing screen after stopping: "You stopped, so the alarm is back." → "You stopped, so you
    start over."
  - welcome screen: "…if you stop halfway, the alarm comes back." → "There's no snooze: it keeps
    ringing until the task is done, and if you stop halfway, you start over."
  - README, GIULIA-TODO (the real-phone test steps) and code comments.
  - Renamed in the code: `comebacks` → `restarts`, `cameBack` → `startedOver`.
- **Decision:** `FINISH-PLAN.md` (the original brief) still says "Ring hold during a task:
  holdRingAsync". I left that file as it was, because it's the brief; this entry replaces that
  decision. The older entries below in this log also describe the quiet hold, because that's how it
  worked on the day they were written.
- **Tests:** a new `src/__tests__/use-ring.test.ts` (4 tests): the phone's alarm is never quieted
  during the task, stopping for longer than the idle time sends you back to start over, each bit of
  progress gives the full time again, and in Expo Go the app vibrates until the task is done.
  `alarm-service.test.ts`: the `holdRing` check is replaced, plus two new tests.

### 2. The lock-screen ringing screen looks like the app

**Before:** over the lock screen, Android showed the alarm library's own screen
(`AlarmSchedulerRingActivity.kt`): plain black, white system font, a white button, and the time
always in 24-hour format.

**Now:** it looks like the app's ringing screen (`src/app/ring/[id].tsx`):

- the morning sky gradient (`sky.morning` from `src/constants/theme.ts`),
- the sun (`colors.dawn` with its soft glow) slowly rising behind the two dark hills from
  `src/components/sky.tsx`, over the dark ground, with the same sizes as the app's screen,
- the date, the big light time (Sora Light, 96), following the phone's 12 or 24-hour setting with a
  small "AM"/"PM" like the app, and the title ("Time to get up", or "Still up?") in Sora SemiBold,
- the task ("Task: Math") above a full-width `colors.dawn` button with `colors.dawnInk` text in
  Sora SemiBold: "Start the task", or "Answer" for the "Still up?" check.

Everything it did before still works the same way: it shows over the lock screen, turns the screen
on, ignores the Back button, and the button hands off to the app (which opens the task).

How:

- The change is in the library's Kotlin file, so it's added to our existing patch
  `patches/react-native-alarm-scheduler+1.1.1.patch` (made with `patch-package`). The patch now has
  two changes: the notification button fix from before, and this screen.
- The Kotlin code stays small: the texts and button are normal Android views, and one small
  `MorningScene` view draws the sky, sun, hills and ground (the hills use the same curve numbers as
  `sky.tsx`). The sun's rise is a 45-second animation; with Android's "Remove animations" setting
  it is simply in place.
- **Fonts:** the `expo-font` config plugin in `app.json` copies `Sora_300Light.ttf` and
  `Sora_600SemiBold.ttf` (from `@expo-google-fonts/sora`) into the Android app
  (`android/app/src/main/assets/fonts/`; checked in the plugin's code, the docs don't say where).
  The screen loads them with `Typeface.createFromAsset`; if a file were missing it uses the phone's
  own sans-serif. Only these two weights are embedded, because only they are used on that screen;
  the rest of the app still loads Sora as before (that also works in Expo Go).
- **Patch check:** I applied the new patch to a freshly downloaded copy of the library (like
  `npm ci` does on GitHub and EAS): it applies cleanly and gives exactly the same code.

### 3. The thin pink line on the home screen

**What it was:** a 1-pixel line across the screen at the bottom edge of the hero scene, plus a
fainter one down the right edge next to the hills. On the emulator the line's color was `#A46370`,
exactly the bottom color of the sky gradient.

**Why:** the landscape (hills, trees, cabin) is one SVG drawing sized to cover the bottom of the
scene: 411.43 × 308.57 dp on a Pixel 8. In real pixels that is 1079.99… × 809.99…, and Android
gives a view a whole number of pixels, rounding down: the drawing became 1079 × 809 instead of
1080 × 810 (I checked with Android's "Show layout bounds"). It also shrank its picture a little to
fit. So the last row and the last column of the scene showed the sky gradient behind it, which is
pink near the horizon. iPhone draws at fractional sizes, so it never had the line.

**Fix** (`src/components/home-scene.tsx`): the drawing is made 1 dp bigger (`BLEED`), so it
reaches past the bottom and right edges, and `preserveAspectRatio="none"` makes it fill its box
exactly. The extra dp is off the screen on the right and under the next section (the same dark
color) at the bottom, so nothing else changes. The ringing screens already did the same thing
(their hills overlap the ground by 1 dp).

### 4. "Test wake-up" rings after 15 seconds

`scheduleTestAlarm` now rings 15 seconds ahead (it was 60), and the message says "Lock your phone
now, it rings in 15 seconds." `GIULIA-TODO.md` (steps 5 and 8) says 15 seconds too. A new test
checks the test alarm is a one-off alarm 15 seconds ahead.

### Tests on the emulator (Pixel 8, Android 15)

I built the release app on this laptop (`npx expo prebuild`, then
`.\gradlew app:assembleRelease "-PreactNativeArchitectures=x86_64"`, 6 minutes) and installed it.
adb refused to install it over the cloud build ("signatures don't match": the cloud build and the
local one are signed with different keys), so I uninstalled the app first, as you said. The two
Sora files are inside the app (`assets/fonts/`).

- **Pink line:** gone. The last row of the scene is now the dark ground color (`#10132B`) and the
  right edge shows the hills, not the sky. Screenshot 22 (home) and 23 (the edge, 6× bigger:
  before on top, after below).
- **Test wake-up:** the message says "Lock your phone now, it rings in 15 seconds." (screenshot
  24), and with the screen locked it rang 15 seconds later.
- **A full real alarm with the screen locked:** I set an alarm for 5:24 PM, closed the app in the
  background (`am kill`, like Android does to save memory), and locked the screen.
  - At 17:24:01 the screen turned on and showed the new ringing screen over the lock screen
    (screenshot 25, after the sun has risen). The Back button did nothing.
  - Loud the whole time: Android's own reports showed the alarm sound playing (MediaPlayer
    "started") at full alarm volume (7 of 7, 0 dB) and the vibration "running", on the ringing
    screen, on the task screen, and after each correct answer.
  - "Start the task" opened the app's task screen: "Keep going. If you stop for 10 s, you start
    over." (the app took 20 s to start, and that time counts).
  - I stopped touching it: the app went back to the ringing screen with "You stopped, so you start
    over." (screenshot 27), still loud. The task started over with new sums.
  - Each correct answer gave the full time again: "Keep going. If you stop for 29 s, you start
    over." (screenshot 26).
  - After the third sum: the sound and vibration stopped, the app showed "You're up", and Android
    had the "Still up?" check set for 5 minutes later. The repeating alarm moved to tomorrow, 5:24 PM.
- **"Still up?" check:** at 17:31:32 it rang over the locked screen with the same look, the title
  "Still up?", "One quick question to prove you're up" and an **Answer** button (screenshot 28).
  It stayed loud and vibrating on the sum screen and after a wrong answer, and stopped after the
  right one ("Still up. Nice.").
- **24-hour time:** with the phone set to 24-hour time, the lock screen shows "17:33" without
  AM/PM. Its digits have the same fixed width as the app's own ringing screen.

### 5. Extra fix found while testing: "Start the task" with the app still open

**What happened:** I tapped "Test wake-up", locked the phone while the app was still open, and
tapped "Start the task" when it rang. The app opened its own ringing screen, so I had to tap
"Start task" a second time. With the app closed (the real alarm above), it went straight to the
sums.

**Why** (from Android's activity log): when the alarm starts, Android briefly brings back the app
that was open last (for about 0.1 s) before it shows the ringing screen over the lock screen. In
that moment the app saw a ringing alarm and opened its own ringing screen, which reads the saved
session once ("ringing"). When "Start the task" was tapped later, the app saved "task" in the
session, but the screen that was already open didn't read it again. This was already like that
before today's changes; it's not caused by them.

**Fix:** `src/lib/session.ts` has a small signal, `requestStartTask`. The code that handles
"Start the task" (`use-alarm-launch.ts`) still saves the session and now also sends this signal,
and the ringing screen (`use-ring.ts`) listens for it and starts the task. A new test checks that
the signal starts the task, and that a signal for another alarm does nothing.

**Tested on the emulator** with a new release build: the same case (the activity log again shows
Android bringing the app back for a moment) now goes straight from "Start the task" to the sums,
and finishing them stops the alarm.

### Checks

- `npx tsc --noEmit`: no errors. `npx expo lint`: no problems.
- App tests (Jest): **78 passed** (7 files; 71 before this round, plus 7 new ones).
- Server (`server/`): `npm run typecheck` and `npm run build` OK, **22 tests passed**.
- `npx expo-doctor`: 19 of 20. The one warning: Expo now expects `react-native` 0.88.2, we have
  0.88.1. That patch came out after the first round (back then it was 20 of 20). **Decision:** I
  didn't update it now, because it changes the native app that I tested above, and it has nothing
  to do with the four fixes. To do it later as its own step: `npx expo install --fix`, then build
  and test again.

## 2026-12-09 · Points 5 and 6: the Android time wheel, and the iPhone look on Android

**What happened first:** you asked whether points 5 and 6 "from my second message" were done.
They weren't: that second message never reached me. This session's record, the session before
it and Claude Code's prompt history on this laptop only contain your first message (points 1 to
4) and the question. So I did 5 and 6 from your short description of them: "the Android time
wheel" and "making Android dialogs and everything else look like the iPhone version". If your
message asked for more than what's below, please send it again.

I cancelled the cloud build that was waiting in the queue (it didn't have 5 and 6), as you asked.
The new one is `20a4d505`, made from the commit with 5 and 6 (link in the summary at the top).

### 5. The time wheel on Android

**Before:** on iPhone the alarm editor shows Apple's time wheel inside the sky card. On Android
it showed the time as big text with "Tap to change the time", which opened Android's round
clock dialog (white, with a teal clock face).

**Now:** Android shows the same wheel, inside the same card: hour, minutes and AM/PM (no AM/PM
with the 24-hour clock), 216 points tall like the iPhone's, with the grey band in the middle and
rows that tilt away and fade towards the top and bottom, like a turning drum. Hours and minutes
go round (after 59 comes 00). Each row that passes gives a small tick (vibration), like on the
iPhone. With TalkBack, each column is "adjustable": swipe up or down to change it.

- New file `src/components/time-wheel.tsx`, written for this app (no new library). The iPhone
  keeps Apple's own wheel.
- **Bug found and fixed while testing:** the first version stopped half a row next to the grey
  band. A row is 36 points, which is 94.5 pixels on the Pixel 8; Android rounds "stop every 94.5
  pixels" down to 94, and the half pixel adds up over the ~70 rows above the middle. Now the
  wheel tells Android the exact stop of every row (`snapToOffsets`), so nothing adds up.

### 6. Android looks like the iPhone version

Everything the app draws itself already looked the same on both. The differences were the
places where Android uses its own system look. Each of them now looks like the iPhone:

| Where | Android before | Now on Android (like the iPhone) |
| --- | --- | --- |
| Dialogs ("Test alarm set", "Delete this alarm?", delete my data…) | white Material dialog, teal buttons on the right | the iPhone's dark alert: centered title and text, blue buttons, Cancel bold and on the left, Delete in red (`src/components/alert.tsx`) |
| Time in the alarm editor | big text and a round clock dialog | the wheel (point 5) |
| On/off switches (alarm list, wake-up check, vibration) | Android's flat switch | the iPhone's switch: a pill with a white thumb that slides (`Toggle` in `src/components/controls.tsx`) |
| Alarm editor and "Register a code" | full screen | a sheet with round top corners below the status bar, over the dimmed screen behind (`PageSheet`) |
| Opening Settings, Privacy, Your mornings | Android's zoom/fade | slides in from the right like on the iPhone (`ios_from_right`) |
| Loading (Your mornings, deleting data) | Android's round spinner | the iPhone's spinner with 8 spokes (`Spinner`) |
| Text cursor and selection in the label field | teal | the app's orange |
| Pull to refresh on Your mornings | white circle, teal arrow | the app's colors (dark circle, orange arrow); the iPhone's own pull-to-refresh can't be copied without rebuilding the list, so this is the closest |

- The iPhone keeps all its own parts: `showAlert` calls the iPhone's `Alert.alert`, `Toggle`
  is the iPhone's `Switch`, and so on. Only Android (and the web) draw the copies.
- `showAlert` works exactly like `Alert.alert`, so every dialog in the app just uses it. The
  dialogs wait in line if two come at once. Android's back button works like Cancel.
- **What stays different, on purpose:** Android's own permission questions ("Allow Wake-Up Alarm
  to send you notifications?") are drawn by Android and can't be changed by an app. Body text uses
  each phone's own font (San Francisco on iPhone, Roboto on Android): Apple's font may not be put
  in an Android app. Sora (times, titles, buttons) is the same on both.
- Tests: new `src/__tests__/iphone-look.test.tsx` (5 tests): the Android dialog shows its texts,
  its buttons work and the next dialog waits; the iPhone uses its own alert; the wheel changes the
  hour, minutes and AM/PM, goes round, and has no AM/PM with the 24-hour clock.

### Found while testing, and fixed

1. **"Start the task" on the lock screen showed the ringing screen again.** During the full alarm
   test, the emulator couldn't write to its storage at the moment of the tap ("disk I/O error" in
   the app's log, the emulator's fault). The app couldn't save "the task has started", so it
   showed "Start task" again. A real phone can also fail to write now and then, so the request
   is now also kept in the app's memory for a minute (`requestStartTask` and
   `takeStartTaskRequest` in `src/lib/session.ts`), and the ringing screen takes it when it opens
   (`use-ring.ts`). Two new tests: the task opens even when saving fails (this test fails without
   the fix, I checked), and a request older than a minute is forgotten. On the emulator, with a
   new build: "Test wake-up", app closed, screen locked, "Start the task" → straight to the sums.
2. **TalkBack could reach the home screen behind the editor sheet.** On Android the home screen
   stays drawn behind the sheet, and TalkBack could still swipe onto its buttons (Settings, Add
   alarm…). The iPhone doesn't allow this, so now the home screen is hidden from TalkBack while
   another screen is in front of it (`importantForAccessibility` in `src/app/index.tsx`). Checked
   on the emulator: with the editor open, only the editor's elements can be reached.
3. **The drawn spinner wasn't one element for TalkBack.** It had the label "Loading" but wasn't
   marked `accessible`, so TalkBack could skip it. Found by a new test; fixed in `controls.tsx`.

### Tests on the emulator (Pixel 8, Android 15, release build)

Location: I set the emulator to Bucharest (`adb emu geo fix 26.1025 44.4268`). The app keeps the
last location for a week, so it still showed California; I cleared the app's data and went
through the onboarding again (notifications and location allowed). Now it shows Bucharest:
sunrise 7:39 AM, sunset 4:35 PM, 1°. Clearing the data also removed the old test alarm.

- **Time wheel (29):** fast flicks and slow drags on each column, all land exactly on a row.
  Set 6:16 PM with the wheel (hour down, minutes up, AM → PM); the sky in the card turned to
  night, "You'll wake up 10 h 36 min after sunrise", and the alarm was scheduled for 18:16:00.
- **Switches:** the wake-up check switch in the editor, the alarm's switch on the home screen
  (30) and Vibrate in Settings (34) look like the iPhone's and turn on and off; TalkBack reads
  them as switches with their name and state.
- **The 6:16 PM alarm** rang on the lock screen at 18:16:01, loud (alarm volume 7 of 7) and
  vibrating, the whole time I did the sums; finishing them stopped it. The wake-up check rang at
  18:23 on the lock screen ("Still up?" in the app's look) and once more for the test alarm at
  18:30 with the app open and the phone unlocked; both times "Answer" opened the sum and the
  answer stopped it.
- **"Test alarm set" (31):** dark, centered, blue OK, like the iPhone. It rang 15 s later on the
  lock screen; "Start the task" went straight to the sums (after fix 1 above).
- **"Delete this alarm?" (32):** Cancel (bold) and "Delete alarm" (red) side by side. Cancel and
  Android's back button close it and keep the alarm.
- **"Register a code" (33):** a sheet over the editor sheet. Cancel closes it.
- **Screens slide in from the right:** too fast for the emulator's screenshots, but one caught
  the first moment: the home screen moving left as "Your mornings" comes in, which is what the
  iPhone's slide does (Android's own animation doesn't move the screen below).
- **Pull to refresh on "Your mornings" (35):** dark circle with an orange arrow.
- **Spinner:** "Your mornings" loads too fast to catch the spinner on the emulator (slowing the
  emulator's network didn't help), so it's covered by a test instead.
- **Pink line:** no pink pixels along the edges of the home screen's landscape (30).

Screenshots are in `docs/screenshots/` (29 to 35).

### Checks

- `npx tsc --noEmit`: no errors. `npx expo lint`: no problems.
- App tests (Jest): **87 passed** (8 files; 78 before, plus 7 for the iPhone look and 2 for fix 1).
- Server (`server/`): `npm run typecheck` and `npm run build` OK, **22 tests passed**.
- `npx expo-doctor`: 19 of 20, the same `react-native` 0.88.2 note as before (not changed, see the
  entry above).
- The emulator was started with 3 GB of memory and Gradle without its background helper
  (`--no-daemon`), because the laptop ran out of memory twice this afternoon. After all the tests
  above were done, Claude Code stopped the emulator once more because the laptop was low on
  memory. I didn't start it again; start it yourself from Android Studio when you need it (the
  app with these changes stays installed, and it remembers Bucharest for a week).

---

# Round 3: better wake-up tasks (branch `better-tasks`)

## 2026-12-10 · Branch and rules

- Started from the latest `main` (`git checkout main`, `git pull`: already up to date at
  `0e9b205`, the merge of pull request #1), then made the branch `better-tasks`.
- Same rules as `FINISH-PLAN.md` section 0: no questions, never push to `main`, never touch
  `server/.env`, no `npm audit fix` of any kind. (`npm` prints its usual "run npm audit fix"
  advice after every install; I ignored it.)
- `package-lock.json` had one uncommitted line on `main` (`"hasInstallScript": true`, written by
  `npm install` because of the `postinstall` script). It's correct, so it's part of this branch.

## 2026-12-10 · The Colors task (replaces "Scan a code")

**What it is:** a "Stroop test". The screen shows a color word, like **PINK**, written in a
different ink color, like blue. You tap the color of the **ink** (blue), not the word. Your brain
reads the word automatically, so it takes real attention: a good wake-up task.

- Easy: 5 rounds. Medium: 8 rounds. Hard: 10 rounds, and each round says either **"Tap the ink
  color"** or **"Tap the word"**, mixed at random (half and half). Easy and medium always ask for
  the ink.
- A wrong tap shakes the task, vibrates (the same "error" buzz as a wrong sum), shows "Not quite,
  back one round" and takes you back one round (never below round 1). Every round is new: the
  word and the ink both change from one round to the next, so you can see something happened.
- Like the other tasks: Sora font, the progress bars at the top (like Math), a light buzz on each
  right tap and a "success" buzz at the end, `onActivity` on **every** tap (right or wrong, so
  thinking hard doesn't count as stopping), and 30 seconds before you start over (`IDLE_SECONDS`,
  the same as Math). Icon: `color-palette-outline`. The task's own color is the light blue that
  Scan had.
- **TalkBack:** the word area reads "Tap the ink color. The word Pink, in blue ink." Each button
  reads its color name. After every tap it announces what happened and the next round, for
  example "Correct. Round 3 of 8. Tap the ink color. The word Yellow, in purple ink." or
  "Not quite, back one round. Round 2 of 8. ...". The progress reads "Round 3 of 8".
- The instruction has a small icon (a paint drop for "ink color", a letter for "word") and the
  important word is underlined, so on hard you can tell the two kinds of rounds apart quickly.

**The four colors, and how I picked them.** Yellow `#FFD552` (the sun), Blue `#8DD9FF` (the
morning sky), Purple `#A87FFF` (the dusk) and Pink `#FF729E` (the sunrise). No red and no green.
I wrote a small script that simulates the three kinds of color blindness (red-blind, green-blind,
blue-blind; the "Machado 2009" model) and measures how different two colors look (the "CIEDE2000"
color difference). It tried thousands of shades in these four color families and kept the set
whose closest pair is still the most different. Result: even for the hardest pair (blue and
purple, for green-blind people) the difference is about 17, where 10 is already easy to see.
I also compared other sets: with orange in it, orange and yellow look almost the same for
red-blind and green-blind people, so there's no orange. All four have a contrast of 6:1 or more
on the dark background, and the dark button text has the same on each button.
Each button is filled with its color **and** has the color's name written on it.

Files: `src/components/tasks/colors-task.tsx` (the screen), `src/lib/stroop.ts` (the colors and
the rounds, no screen code, so it's easy to test), `src/lib/tasks.ts` (5/8/10 rounds, hint, icon).

## 2026-12-10 · Scan removed completely

- Deleted: the Scan task (`scan-task.tsx`), the camera scanner (`code-scanner.tsx`), the "Your
  code" section and the "Register a code" sheet in the alarm editor, and the rule "a scan alarm
  needs a code before you can save it".
- The fallback rules (`task-fallback.ts`) no longer mention Scan: only Shake on a phone without a
  motion sensor switches to Math now. "Switch to Math" after 10 minutes still works for every task.
- `expo-camera` uninstalled (`npm uninstall expo-camera`), and its plugin removed from `app.json`.
  The app no longer asks for the camera: after `npx expo prebuild --clean` the Android manifest
  has no `CAMERA` (and no `RECORD_AUDIO`) permission any more.
- Privacy page (in the app) and `docs/PRIVACY.md`: the camera bullets and "scan codes" are gone;
  both now say "Camera: not used. The app never asks for it." README: Colors instead of Scan in
  the task list, and the new files in "Project structure". The welcome screens list the tasks
  from `TASKS`, so they show Colors by themselves (the onboarding test now checks that).
- **Left on purpose:** the README lines about scanning the QR code that `npm start` shows. That's
  how Expo Go opens the app on a phone, not the Scan task.

**Migration (old data on a phone).** `src/lib/migrations.ts`, used when the app loads its data:
- Saved **alarms** with the task "scan" become "colors" (same time, days, label, difficulty), and
  the scanned code is thrown away. The fixed list is saved right away. If nothing needs fixing,
  nothing is written.
- **Settings** with the default task "scan" become "colors" (and are saved).
- An alarm that was **ringing** with Scan while the app got updated carries on with Colors.
- **Wake-ups** keep "scan": they really happened with that task. "Your mornings" shows them as
  "Scan a code" with a QR icon in grey (before, an unknown task would have shown as Math).
- Because the task is part of each alarm's "fingerprint", a migrated alarm is scheduled again,
  so the lock screen says "Task: Colors" instead of "Task: Scan a code".
- Tests: `src/__tests__/migrations.test.ts` (8 tests).

## 2026-12-10 · Server: "colors" is a valid task

- `server/src/models.ts` has the list of tasks once (`TASKS`: math, memory, shake, colors, scan),
  and both the request check (`app.ts`) and the database model use it, so they can't disagree.
  "scan" stays valid, so old wake-ups can still be sent again (for example after a new sleep grade).
- 4 new server tests (26 in total): the check accepts all five tasks, refuses unknown ones (also
  "Colors" with a capital C), the API saves a "colors" and a "scan" wake-up and refuses "rainbow",
  and the database model itself accepts "colors" and "scan".
- Server version 1.1.0 → 1.2.0.
- **Important:** the online server (Render) deploys from `main`, so until this branch is merged it
  refuses wake-ups with "colors". The app treats a refused wake-up as "sent" (retrying can't fix a
  really broken one), so a Colors wake-up done with the new app **before** the new server is live
  never reaches "Your mornings". That's why `docs/GIULIA-TODO.md` says to share the new APK only
  after merging and after Render shows the new deploy as **Live**.

## 2026-12-10 · Math: more kinds of sums

Still 2 sums on easy, 3 on medium and 3 on hard. Every answer is a whole number above 0 (the
keypad has no minus key), at most 3 digits.
- **Easy:** one + and one − sum, in random order (like `34 + 8`, `52 − 7`).
- **Medium:** one +, one − and one × sum (like `47 + 36`, `63 − 28`, `7 × 8`).
- **Hard:** two-step sums: a × or ÷ first, then + or − (like `12 × 7 − 15`, `96 ÷ 8 + 23`). The
  three sums always have at least one × and one ÷. Divisions always come out exact.
  Because the × or ÷ is always first, working left to right gives the same answer as "× and ÷
  first", so nobody gets it wrong because of the order of operations.
- The minus is the real minus sign (−), as wide as +. A long hard sum shrinks a little on a narrow
  phone instead of breaking onto two lines.
- **"Still up?"** is still one easy sum (now + or −).
- Hints in the editor and settings: "2 sums with + and −", "3 sums with +, − and ×",
  "3 two-step sums with × and ÷".
- **TalkBack** reads "What is 12 times 7 minus 15?" and "96 divided by 8 plus 23" (before, a
  second × wasn't read as "times").
- The sums are made in `src/lib/math-problems.ts`. Tests: `math-problems.test.ts` makes 300 sets
  of sums per difficulty and checks every answer by working it out, the kinds per difficulty, the
  exact divisions, the spoken text and the hints; `math-task.test.tsx` solves the task on the
  keypad at every difficulty, checks a wrong answer keeps the same sum, and the "Still up?" sum.

## 2026-12-10 · Checks and the React Native patch

- `npx expo-doctor` said Expo now expects `react-native` 0.88.2 (we had 0.88.1). Last round I left
  it "to do later as its own step, then build and test again". This round rebuilds and re-tests the
  native app anyway, so I did it now: `npx expo install --fix` → `react-native` 0.88.2. Then
  expo-doctor: **20 of 20**.
- `npx tsc --noEmit`: no errors. `npx expo lint`: no problems.
- App tests: **120 passed** in 12 files (87 before; Scan tests removed, 33 new tests for Colors,
  Math, the migration and onboarding).
- Server: `npm run typecheck`, `npm run build` OK, **26 tests passed** (22 before).
- Commits: `78b59b0` (server), `d0a29e0` (app).

## 2026-12-10 · Local release build: stopped (laptop out of memory)

- `npx expo prebuild -p android --clean --no-install` regenerated `android/` without the camera
  plugin (`package.json` unchanged). The manifest has no `CAMERA` permission any more.
- Then `gradlew --no-daemon app:assembleRelease -PreactNativeArchitectures=x86_64` (only the
  emulator's processor type). After about 785 build steps, while compiling React Native's C++
  code, Claude Code stopped the build because the laptop was critically low on memory (about
  4 GB free of 16 GB at the start; Discord, Chrome and VS Code were open). There was no build
  error. I didn't restart it on my own: that needs your OK, ideally with Discord and Chrome
  closed first. The emulator wasn't started, so the emulator tests, the screenshots and the cloud
  build are still to do.

## 2026-12-10 · Local release build: second try, finished

- You closed Discord and Chrome, so I started the build again, this time with
  `--max-workers=2` (fewer things compiled at the same time, so less memory needed):
  **BUILD SUCCESSFUL in 4 min 23 s**. The APK is 41 MB (emulator processor only).
- The APK's permission list (checked with Android's `aapt2` tool) has **no `CAMERA`** any more.
- The emulator still had the cloud build (EAS) installed, which is signed with a different key,
  so Android refused to install over it. As you said, I uninstalled it first, then installed
  the new APK. (That also wiped the emulator's saved alarms, so the "scan → colors" migration
  could only be tested by the unit tests, not on the emulator. Step 5 of `GIULIA-TODO.md` asks
  you to check it on your phone.)

## 2026-12-10 · Emulator test: Colors and Math at every difficulty, a real locked alarm

All tests on the release build, with the screen locked before every ring. Screenshots 36 to 51
in `docs/screenshots/`.

- **Welcome screen** lists Math, Memory, Shake and **Colors** (no Scan, no QR code) (36).
- **Colors Easy:** the editor says "5 rounds, tap the ink color" (37). Locked phone →
  "Task: Colors" on the ringing screen (38) → the task (39). 5 rounds. A wrong tap on purpose at
  round 3: the screen shook, "Not quite, back one round" appeared and the progress went back to
  round 2 (40). Done after 5 right rounds, then the "You're up" screen.
- **Colors Medium:** "8 rounds, tap the ink color". 8 rounds, a wrong tap at round 4 went back to
  round 3 (41: round 6). Done in 30 s.
- **Colors Hard:** "10 rounds, tap the ink color or the word, as it says" (42). The rounds mixed
  "Tap the word" (with the **Aa** icon) and "Tap the ink color" (with the paint bucket icon), as
  planned (43). A wrong tap at round 5 went back to round 4. Done after 10 rounds.
- **Math Easy:** "2 sums with + and −" (44). Sums: 58 − 4 (45), 30 + 6. No minus key on the
  keypad.
- **Math Medium:** "3 sums with +, − and ×". Sums: 9 × 7 (46), 78 − 56, 83 + 17: one of each.
- **Math Hard:** "3 two-step sums with × and ÷" (47). Sums: 72 ÷ 8 + 16 (48), 11 × 8 + 32,
  91 ÷ 7 − 5. The divisions are exact, every answer is a whole positive number, and the longest
  sum fits on one line.
- **What TalkBack says** (read from the phone's accessibility events): for example "Correct.
  Round 2 of 10. Tap the word. The word Purple, in blue ink." and "Correct. Sum 2 of 3: 11 times
  8 plus 32". The buttons are read as "Yellow", "Blue", "Purple", "Pink".
- **A real alarm, not a test:** I set the alarm to 9:18 PM (Colors Medium, "Still up?" on), saved
  it and locked the screen. It rang at 9:18 over the lock screen with "Task: Colors" (49).
  8 rounds, done. Five minutes later "Still up?" rang on the locked phone (50) with **one easy
  sum**, 33 − 3 (51). Answered → "Still up. Nice."
- **A note about my test tool:** the first time, the task said "You stopped, so you start over".
  That was my fault, not the app's: the tool I used to read the screen waits until the screen
  stops changing, and the task screen changes every second (the countdown), so each read took
  about 10 s and the 30 s ran out. I switched to reading what TalkBack announces, which is
  instant. The app did the right thing.

**One thing I saw on the stats screen (expected, not a bug in the new code):** "Recent
wake-ups" shows the Math wake-ups but **not the Colors ones**. The server on Render still runs the
old code, which says "task is not a known task" for "colors". The app doesn't resend a wake-up the
server refused (resending can't fix an invalid one), so these test wake-ups from the emulator are
never saved. That's exactly why `GIULIA-TODO.md` says: merge first, wait until Render shows the
new deploy as **Live**, and only then share the new APK. After that, Colors wake-ups are saved
(the server tests check it).

## 2026-12-10 · All checks again

- `npx tsc --noEmit`: no errors. `npx expo lint`: no problems.
- App tests: **120 passed**. Server: typecheck and build OK, **26 tests passed**.
- `npx expo-doctor`: **20 of 20 checks passed**.
