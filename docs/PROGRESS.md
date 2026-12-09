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

