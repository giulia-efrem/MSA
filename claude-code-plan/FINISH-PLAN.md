# Wake-Up Alarm: plan to finish the app (Android, autonomous)

This file is the complete brief for Claude Code. **Work through it from start to finish on your own.** Every decision you need is already made below. Giulia does not want to approve plans or answer questions while you work.

## 0. How to work (read this first)

### 0.1 Autonomy rules
1. **Do not use plan mode and do not wait for approval.** Do not ask Giulia questions. When something is unclear, choose the option that best fits this document, write the decision and the reason in `docs/PROGRESS.md`, and keep going.
2. **Only things that physically need Giulia stop a step:** typing a password, paying money, creating an account, a Windows "allow this app to make changes" prompt, or testing on a real phone in her hand. Never wait for these. Add the item to `docs/GIULIA-TODO.md` (short, numbered, plain steps), then continue with any work that does not depend on it.
3. **If something fails, fix it yourself.** Read the error, check the docs, try another approach. After 3 different failed approaches to the same problem, record it in `docs/PROGRESS.md` and `docs/GIULIA-TODO.md` with the exact error, and move on to the next independent task.
4. **If this document is wrong** (an API name differs, an option does not exist in the installed version), follow the real documentation, adapt, and note it in `docs/PROGRESS.md`. Do not stop.
5. Keep `docs/PROGRESS.md` updated as you go: one dated entry per finished step (what changed, which checks passed, decisions made). Giulia will read it afterwards instead of watching.
6. Explain things in `docs/PROGRESS.md` and `docs/GIULIA-TODO.md` in simple language. Giulia is a student and is learning.

### 0.2 Git rules
- Work on a branch called `android-alarms` (create it from the current `main`). **Never commit to `main` or push to `main`.** Render deploys the server from `main`, so nothing goes live until Giulia merges.
- Commit after every finished step with a clear message. Push the branch (`git push -u origin android-alarms`) at the end of each phase. Run `git pull --rebase origin android-alarms` before pushing. Never force push, never `git reset --hard`, never rewrite history.
- At the very end, if the GitHub CLI (`gh`) is installed and logged in, open a pull request from `android-alarms` to `main` with a summary. Otherwise add "merge the pull request" steps to `docs/GIULIA-TODO.md`.

### 0.3 Project rules
1. Read `AGENTS.md` and follow it. Expo changes every SDK: before using any Expo or EAS API, check the SDK 58 docs (`https://docs.expo.dev/versions/v58.0.0/`) and `https://docs.expo.dev/llms.txt`. Do not code from memory.
2. Before using `react-native-alarm-scheduler`, read its documentation: the page for AI agents and its `llms.txt` (linked from its README, docs at `https://react-native-alarm-scheduler.vercel.app`), the API reference, the "Completion gating" and "Ring hold" guides, and the Android platform page. After installing, also read `node_modules/react-native-alarm-scheduler/README.md` and its type definitions. Use only options that exist in the installed version.
3. Install app packages with `npx expo install <package>`, never plain `npm install`. The server uses plain `npm install` inside `server/`.
4. Never create or edit `android/` or `ios/` by hand. They are generated (Continuous Native Generation) and git-ignored. Configure native behavior only in `app.json` and config plugins.
5. Keep the current look and feel (colors in `src/constants/theme.ts`, Sora font, sunrise theme). New screens must match it. Touch targets at least 44 px, real accessibility labels.
6. Never read, print, or commit `server/.env` (database password). Do not run `npm audit fix` in any form.
7. Keep the code cross-platform. iOS is not built or tested, but the app must still run in Expo Go on iPhone as a preview.
8. **Checks after every step:** `npx tsc --noEmit` and `npx expo lint` (from the project root), and once they exist the app tests. After every phase also run `npx expo-doctor`, and in `server/`: `npm run typecheck`, `npm run build`, and the server tests. Fix everything before committing.

## 1. Context

**The app.** "Wake-Up Alarm" is a university team project: an alarm clock that only stops after you finish a task (Math, Memory, Shake, or Scan a code you registered somewhere in your home). The premise: students oversleep and miss lectures. It has a sunrise themed design: the home screen shows the real sky (sun and moon from real astronomy), live weather, and a small landscape with a cabin. After waking up the user grades their sleep from 1 to 10, and a "Your mornings" screen shows stats from the backend.

**Decision: real alarms and installable builds are for Android only.** iPhone users can open the app in Expo Go to see the design and try the tasks (preview mode, no real ringing).

**Stack.**
- App: Expo SDK 58, React Native 0.88, TypeScript, Expo Router (routes in `src/app/`), React Context for state, AsyncStorage on the phone.
- Libraries already used: expo-location, expo-camera, expo-sensors, expo-haptics, expo-linear-gradient, react-native-svg, suncalc, @expo-google-fonts/sora, @react-native-community/datetimepicker.
- Weather: Open-Meteo API, called directly from the phone (`src/lib/weather.ts`).
- Backend: `server/` folder, Node 22, Express 5, Mongoose 9, MongoDB. Each phone gets a random id and secret key from `POST /api/devices` and sends `Authorization: Bearer <key>`. Routes: `PUT /api/wakeups` (batch of up to 100, upsert), `GET /api/wakeups`, `GET /api/stats`, `DELETE /api/me`, `GET /api/health`. Rate limited, helmet, 64 kb body limit.
- Hosting: backend on Render (free web service, root directory `server`, build `npm install --include=dev && npm run build`, start `npm start`), database on MongoDB Atlas (free cluster). The app reads the server address from `EXPO_PUBLIC_API_URL` in `.env` (project root, not secret).

**Important files.**
- `src/lib/alarm-service.ts`: the ONLY place that talks to the phone's alarm system. Today it is a preview stub (`IS_PREVIEW = true`) that only logs.
- `src/lib/alarms-context.tsx`: alarms and wake-up records, saving, syncing.
- `src/lib/api.ts`: backend client (keys, batch sync, re-register on 401, warm-up of the sleeping Render server).
- `src/lib/time.ts`: `nextRing()`, streaks, formatting. `src/lib/tasks.ts`: task info and `IDLE_SECONDS`.
- `src/app/index.tsx` (home), `src/app/alarm/[id].tsx` (editor, has a "Test wake-up" button), `src/app/ring/[id].tsx` (ringing, task, done screen with sleep grade), `src/app/stats.tsx` (Your mornings).
- `src/components/tasks/*` (the four tasks), `src/components/home-scene.tsx`, `sky.tsx`, `weather-layer.tsx`.

**Current limits (what this plan fixes).** Alarms never ring on their own (Expo Go only, vibration only, only through "Test wake-up"). The idle timeout only works inside the app. The wake-up check is only text. No installable build, default icon, no onboarding, no tests, no CI.

**People and devices.** Giulia develops on a **Windows laptop** (VS Code). Expo account `giulia-efrem` (already logged in). GitHub repo `giulia-efrem/MSA`. Her own phone is an iPhone. Android testing happens on an **Android emulator on the laptop (you set it up and drive it yourself)** and finally on a teammate's Android phone (Giulia does that one).

## 2. Decisions already made (do not ask about these)

| Topic | Decision |
| --- | --- |
| Alarm library | `react-native-alarm-scheduler`, latest version compatible with SDK 58 |
| Gating | The alarm never stops on its own and has no stop button. Only finishing the task ends it (`completeNativeAlarmAsync`) |
| Ring hold during a task | `holdRingAsync` renewed on each bit of progress, hold length = `IDLE_SECONDS` of the task |
| Wake-up check | 5 minutes after the task, a real one-off alarm, cleared by one easy math question |
| Escape hatch | Impossible task switches to Math automatically; after 10 minutes of ringing show "Can't do this task? Switch to Math" |
| Snooze | None, by design |
| Alarm sound | An original rising chime you generate with a script (no copyrighted audio), one sound only |
| Onboarding | 3 screens: what the app does (task to stop, no snooze), permissions (alarms and notifications, then location), battery optimization tip |
| 12 or 24 hour time | Follow the phone's setting via `expo-localization` |
| Settings screen | Default task and difficulty, vibration on or off, battery optimization tip, delete my data from the server, privacy page, app version, Open-Meteo credit |
| App name and id | "Wake-Up Alarm", Android package `com.giuliaefrem.wakeupalarm` (already in `app.json`), version `1.0.0` |
| Icon | A rising sun (`#FFB27A`) over two dark purple hills on `#10132B`, simple and flat, readable at small sizes |
| Builds for testing | Local Android builds on the laptop (`npx expo run:android`), unlimited and fast |
| Build for sharing | One EAS cloud build, `preview` profile, Android APK, at the end |
| App tests | `jest-expo` and React Native Testing Library |
| Server tests | `node:test`, `supertest`, `mongodb-memory-server` |
| CI | GitHub Actions, one job for the app, one for the server |
| Emulator | Pixel 8 profile, Android 15 (API 35) Google APIs image, x86_64 (arm64-v8a if the laptop has an ARM processor) |

## 3. Phase 0: preflight and Android tooling

1. Create the branch `android-alarms`. Create `docs/PROGRESS.md` and `docs/GIULIA-TODO.md`.
2. Check `.env` in the project root contains `EXPO_PUBLIC_API_URL`, and that `<that address>/api/health` answers `{"ok":true,"database":true}` (it may take up to a minute to wake). If it is missing or failing, add "finish the Atlas and Render setup" to `docs/GIULIA-TODO.md` and continue (local tests do not need it).
3. Check `npx eas-cli@latest whoami` shows `giulia-efrem`. If not, add "log in to EAS" to the TODO and continue (only the final build needs it).
4. **Set up Android tooling on Windows** without Android Studio's setup wizard where possible:
   - Install a JDK 17 (for example `winget install --id EclipseAdoptium.Temurin.17.JDK -e`) and the Android command-line tools (or Android Studio with `winget install --id Google.AndroidStudio -e` if the command-line route fails). Windows may show a permission prompt that Giulia must click. Add a TODO line telling her to expect it.
   - Install with `sdkmanager`: `platform-tools`, `emulator`, the platform and build tools Expo SDK 58 needs (check the SDK 58 docs), and the emulator system image from section 2. Accept licenses non-interactively.
   - Set `ANDROID_HOME` and add `platform-tools` and `emulator` to the user `PATH` (persist with `setx`, and also set them in each command you run, since existing terminals do not see new variables).
   - Create the emulator with `avdmanager` and start it. Confirm `adb devices` lists it.
5. Write `docs/ANDROID_TESTING.md`: how Giulia starts the emulator herself, how to install an APK on it (drag and drop onto the window), and how a teammate installs the shared APK on a real phone (allow "install unknown apps").
6. Commit, then go to Phase 1.

## 4. Phase 1: real alarms on Android

### 4.1 Library and configuration
- `npx expo install react-native-alarm-scheduler expo-dev-client`. Add the library's config plugin to `app.json`, including `alarmKitUsageDescription` ("Wake-Up Alarm schedules your alarms so they ring even when the app is closed.") so a future iOS build has it.
- Note in `docs/PROGRESS.md` which Android permissions the plugin adds, one plain line each.

### 4.2 alarm-service.ts
Rewrite the inside of `src/lib/alarm-service.ts`, keeping it the single integration point. Keep the current exports working (`syncAlarms`, `stopRinging`, `scheduleWakeCheck`) and add what you need (for example `requestAlarmPermissions`, `getAlarmPermissionState`, `getLaunchAlarm`, `holdRing`, `completeAlarm`, `scheduleTestAlarm`).
- Replace `IS_PREVIEW` with a value that is true in Expo Go (check `Constants.executionEnvironment` against the SDK 58 docs) and on iOS, false in Android builds. In preview mode keep today's behavior exactly. Update every place that imports `IS_PREVIEW`.
- **Weekday mapping:** the app's `days` use 0 = Sunday to 6 = Saturday, the library uses ISO 1 = Monday to 7 = Sunday. Write a helper with tests. Empty `days` means a one-time alarm at the next occurrence (`nextRing()`).
- `syncAlarms(alarms)` must be idempotent and cheap: keep a stored map from app alarm id to native alarm id(s) and a fingerprint of what was scheduled; cancel removed or disabled alarms, reschedule changed ones, schedule new ones, leave unchanged ones alone.
- Schedule with completion gating using the installed version's documented Android options: no automatic stop (for example `maxRingDurationSeconds: 0`) and the mode where the only way out opens the app.
- Title: the alarm label, or "Time to get up". Subtitle (if supported): the task name.

### 4.3 Opening the app from an alarm
- On every launch and every return to the foreground, read the library's handoff and current alarm context as its README shows (`getPendingNativeAlarmHandoffAsync`, `getCurrentAlarmContextAsync`), find the app alarm, and `router.replace` to `/ring/[id]`. Clear the handoff. Do it in one hook used from `src/app/_layout.tsx`.
- Persist an "active ringing session" (alarm id, start time, task, comeback count). If the app is killed mid-task, reopening goes straight back to the task.

### 4.4 Ring screen in native mode
- In `src/app/ring/[id].tsx`, on every `onActivity` call `holdRing` with the task's `IDLE_SECONDS`. If the user stops, the native ring returns on its own. Keep the on-screen countdown in sync with the hold. Count comebacks.
- On finish: `completeAlarm`, `stopRinging`, then `scheduleWakeCheck`. Keep the in-app vibration only as a backup when no native alarm is active. Never double-ring.

### 4.5 Wake-up check
- `scheduleWakeCheck(alarm, 5)` schedules a real one-off alarm. When it rings, show "Still up?" with one easy math question. Add optional `wakeCheck: "passed" | "missed"` to `WakeRecord`, send it to the server (`server/src/models.ts` and the validation in `server/src/index.ts` accept it), and add "wake-up checks passed" to the stats if simple. Missed means it was never answered within 30 minutes.

### 4.6 Sound
- Generate the chime (section 2) as a WAV with a small script, save it to `assets/sounds/`, and use it as the alarm sound if the library supports a bundled sound. Otherwise keep the default. Keep the generator script in `scripts/`.

### 4.7 Permissions and onboarding
- Build the 3 onboarding screens (section 2), shown once on first launch (remember it in AsyncStorage), in the app's style. Request permissions with the library's `requestPermissionsAsync` and expo-location.
- If alarm permission is missing later, show a banner on the home screen with a button to the right settings page (the library's helper if it has one, else `Linking.openSettings()`).
- Battery optimization tip with a button to the setting if the library or a documented intent supports it. Some brands (Samsung, Xiaomi and others) delay or kill alarms.

### 4.8 Never trap the user
- Switch to Math automatically when a task is impossible: Scan without a saved code or without camera permission, Shake when `Accelerometer.isAvailableAsync()` is false.
- After 10 minutes of ringing, show "Can't do this task? Switch to Math".

### 4.9 Testing support
- In Android builds, the editor's "Test wake-up" button schedules a real one-off alarm 1 minute from now and says "Lock your phone, it rings in 1 minute". In Expo Go it keeps opening the preview ring screen.
- Remove the home screen "Preview mode" note in Android builds. In Expo Go change it to: "Preview: real alarms ring in the Android app."

### 4.10 Test it yourself on the emulator
Build and install with `npx expo run:android` (debug, with the development server) while working, and with `npx expo run:android --variant release` for the final checks (check the exact flag in the docs). Drive the emulator with `adb`:
- Take screenshots (`adb exec-out screencap -p > shot.png`) and look at them to check the screens. Use `adb shell uiautomator dump` to find buttons and `adb shell input tap x y` to press them.
- Check scheduled alarms with `adb shell dumpsys alarm` (filter by the package name).
- **"App closed" test:** press Home (`adb shell input keyevent KEYCODE_HOME`), then `adb shell am kill com.giuliaefrem.wakeupalarm`. **Never use `am force-stop` for this test:** Android cancels an app's alarms on force stop by design, so it would look like a bug that real users never hit.
- **"Phone locked" test:** `adb shell input keyevent KEYCODE_POWER` to turn the screen off before the alarm time.
- Verify with screenshots that the full-screen ring appears on the lock screen, that the task screen opens, that the ring returns when you stop interacting for longer than the hold, and that finishing the task ends it.
- **Reboot test:** schedule an alarm 3 minutes ahead, `adb reboot`, wait for boot, confirm it still rings.
- **Shake task:** the emulator console can set the accelerometer (`adb emu sensor set acceleration x:y:z`). Use it to simulate shakes. Scan cannot be fully tested on the emulator: cover its logic with unit tests and add a real-phone check to the TODO.
- Write what you tested and the result in `docs/PROGRESS.md`. Save a few screenshots in `docs/screenshots/` (committed) so Giulia can see them.

## 5. Phase 2: polish

1. **"Next alarm" label** on the home screen: a small label with an alarm clock icon in `colors.dawn` right above the big time, so it is not mistaken for the current clock. Move "Rings tomorrow, in 20 h 57 min" just under the time.
2. **12 or 24 hour time** everywhere, from the phone's setting.
3. **Settings screen** (gear button in the home header) with the items from section 2. "Delete my data from the server" reuses `deleteMyData()` from `src/lib/api.ts`.
4. **Accessibility:** labels on Memory tiles and Math keypad keys, announce task progress, check that large font sizes do not clip (home, ring, done screens), and contrast of grey text.
5. **Android details:** the ring screen cannot be left with the back button until the task is done (verify in the build), and nothing hides behind the navigation bar.
6. Re-test on the emulator with screenshots.

## 6. Phase 3: the installable Android app

1. **Icon and splash:** draw the icon from section 2 as SVG, convert to a 1024x1024 PNG with a script (for example `@resvg/resvg-js` run with npx, nothing added to the app's dependencies), and create the Android adaptive icon layers (foreground, background, monochrome) and the splash image. Update `app.json`. Keep the script in `scripts/`.
2. **`eas.json`** with profiles `development` (development client, internal distribution), `preview` (internal distribution, `android.buildType: "apk"`), and `production` (app bundle, `autoIncrement: true`). Put `EXPO_PUBLIC_API_URL` from `.env` in the `env` of each profile.
3. Link the project with `npx eas-cli@latest init` (non-interactive flags if available), then run **one** cloud build: `npx eas-cli@latest build -p android --profile preview --non-interactive --wait`. The free plan uses a low-priority queue, so waiting can take a while. Let EAS create and manage the Android keystore.
4. Download the APK, install it on the emulator, and run the key checks from 4.10 again on this build.
5. Put the install link in `docs/GIULIA-TODO.md` and `README.md`, with how to share it (link or QR code) and how people allow "install unknown apps". Explain that a newer APK installs over the old one without losing alarms.
6. If the EAS build cannot run (not logged in, quota), keep a locally built release APK as a fallback, explain in the TODO how Giulia can share it, and add the EAS steps for later.

## 7. Phase 4: quality

1. **App tests:** `nextRing()` (repeat days, one-time alarms, midnight, daylight saving changes), the weekday mapping, streaks, `score.ts`, `messages.ts`, `api.ts` (mock fetch and AsyncStorage: registration, 401 then re-register and re-sync, batches of 50, `syncFrom` after deleting data), alarm-service with the library mocked (sync diffing, preview mode in Expo Go and on iOS), and a render test of the onboarding.
2. **Server tests:** missing or wrong key gives 401, batch validation and partial rejection, upsert without duplicates, two phones isolated, delete, stats, the new `wakeCheck` field, rate limit.
3. **GitHub Actions** (`.github/workflows/ci.yml`) on every push and pull request: app job (`npm ci`, `npx tsc --noEmit`, `npx expo lint`, tests) and server job (`npm ci`, typecheck, build, tests). Push the branch and confirm the workflow passes (with `gh run list` if `gh` is available).
4. **README.md** rewritten for the team: what the app is, how to run it in Expo Go, how to run the server locally, how deployment works (Render and Atlas), how to build and share the Android app, and the project structure.
5. **docs/PRIVACY.md:** no accounts; the server stores a random phone id, wake-up times, task, time taken, sleep grades and wake-up checks; location is used on the phone and sent to Open-Meteo only to fetch local weather; how to delete data (the button in Settings and Your mornings). Link it from Settings.

## 8. Finish

1. Run every check one last time, push `android-alarms`, open the pull request (or write the merge steps in the TODO).
2. Make `docs/GIULIA-TODO.md` short and final: what she must do, in order. It should end with the real-phone test on a teammate's Android phone (set an alarm 2 minutes ahead, lock the phone, put it down, check it rings full-screen and only stops after the task, including Scan with a printed QR code), and merging the pull request.
3. Write a final summary at the top of `docs/PROGRESS.md`: what works, what was tested and how, known limits (for example brands with aggressive battery saving, and that iPhone stays a preview).

## 9. Definition of done

- [ ] With the screen off and the app closed, an alarm rings at the set time on the emulator.
- [ ] It cannot be stopped without finishing the task. Stopping progress makes the ring come back.
- [ ] Repeating alarms ring on the right days. One-time alarms switch off after ringing.
- [ ] The wake-up check rings 5 minutes later.
- [ ] Alarms survive a reboot.
- [ ] Impossible tasks fall back to Math. Nobody can get trapped.
- [ ] Onboarding and permission screens work. Denied permissions show a clear fix.
- [ ] Offline: alarms still ring, wake-ups sync later.
- [ ] Two different phones see only their own data in "Your mornings".
- [ ] The APK from the EAS link installs on a device that never had the app.
- [ ] Expo Go preview still works on iPhone and Android.
- [ ] TypeScript, lint, expo-doctor, app tests, server tests and CI are all green.
- [ ] `docs/PROGRESS.md`, `docs/GIULIA-TODO.md`, `docs/ANDROID_TESTING.md`, `docs/PRIVACY.md` and `README.md` are written.
