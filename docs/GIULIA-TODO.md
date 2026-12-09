# Things only Giulia can do

Everything else is done and written down in `docs/PROGRESS.md`. These need you (a browser login,
a real phone, or a decision only you can make), in this order. None of them needs a password typed
into a terminal, a payment, or a Windows admin prompt.

## 1. Open the pull request (5 minutes, in the browser)

The GitHub command-line tool (`gh`) isn't installed, so I couldn't open it myself.

1. Go to **https://github.com/giulia-efrem/MSA/pull/new/android-alarms** (logged in to GitHub).
2. Check that it says **base: `main`** ← **compare: `android-alarms`**.
3. Title: `Real Android alarms, settings, tests and CI`
4. Description: copy everything between the two lines below.

---

Real alarms on Android, plus everything from `FINISH-PLAN.md`. Full diary in `docs/PROGRESS.md`.

**What changes**
- Android: real alarms with `react-native-alarm-scheduler`. They ring with the app closed, the
  screen off and after a restart, full screen over the lock screen, with no stop or snooze button.
  They keep ringing loud and vibrating until the task is finished; if you stop halfway, you start
  the task over. The lock-screen ringing screen looks like the app (sky, sun, Sora font).
- "Still up?" wake-up check 5 minutes after the task (one easy sum), counted on "Your mornings".
- Onboarding (3 steps), permission banner, battery tip, settings screen (default task and
  difficulty, vibration, delete my data, privacy page, version, credits).
- 12/24-hour time from the phone's setting, "Next alarm" label, accessibility labels and
  announcements for TalkBack.
- The Android app looks like the iPhone version: the same time wheel in the alarm editor, the
  iPhone's dark dialogs, switches and loading spinner, the editor as a sheet, and screens that
  slide in from the right.
- If two alarms ring at the same time, the one that was interrupted rings again afterwards.
- Two small changes to the alarm library (`patches/`, applied by `patch-package`): the button on
  the alarm notification works on Android 12+ when the phone is unlocked, and the lock-screen
  ringing screen has the app's look.
- New icon and splash, EAS project and build profiles (`eas.json`).
- Tests: 87 app tests (Jest) and 22 server tests; GitHub Actions runs types, lint and tests.
- iPhone stays an Expo Go preview, exactly as before.

**After merging:** the online server on Render must be updated from `main`, otherwise the
"Still up?" results are not saved (the old server code drops them).

**Tested** on the Android emulator (Pixel 8, Android 15), with screenshots in `docs/screenshots/`,
and in Expo Go on the emulator.
Still to do before merging: the real-phone test (see `docs/GIULIA-TODO.md`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

5. Click **Create pull request**. Don't merge yet (step 5).
6. At the bottom of the pull request, the **CI** check should turn green within about 5 minutes.
   If it's red, click "Details" to see which step failed.

## 2. Share the Android app with your team

APK download page (from the cloud build, with everything up to the time wheel and the iPhone
look): **https://expo.dev/accounts/giulia-efrem/projects/alarmApp/builds/20a4d505-91f8-429b-b234-885ec48fcd8a**

Open it first on the laptop. When I finished, the build was still waiting in Expo's free queue
("In queue" or "In progress": wait and reload). When it says **Finished**, the page has an
**Install** button (on a phone) and a download link. If it says **Errored**, start a new build
(README, "Build the Android app"). The download is kept for about two weeks.

On the emulator: it has an app I built on the laptop. To install the cloud APK there, uninstall
the app first (Android refuses to update it, because the two are signed differently).

Send this link to the teammates with Android phones, together with the install steps in
`README.md` ("Download the Android app"). The link opens a page on expo.dev with an "Install"
button; on the phone, Android will ask to allow installing apps from the browser and Play Protect
may warn that the app is unknown ("More details" → "Install anyway").

## 3. Print a QR code for the Scan task

The Scan task needs a real code to scan, somewhere outside the bedroom. Any QR code or barcode
works (a cereal box barcode, a QR code printed from any free QR generator with a word like
"kitchen"). Print one and stick it up, for example in the kitchen or the bathroom.

## 4. The real-phone test (on a teammate's Android phone, about 20 minutes)

The emulator can't show everything a real phone does (real sleep, the phone maker's battery
saver, vibration, a real camera). Do this once on a real Android phone:

1. Install the APK from step 2 and open the app. Go through the 3 welcome steps and tap
   **Allow** for each permission. On step 3 tap **Open battery settings** and set Wake-Up
   Alarm to "Unrestricted" / "Don't optimize" (the name depends on the phone).
   - Samsung: also Settings → Battery → Background usage limits → **Never sleeping apps** → add
     Wake-Up Alarm.
   - Xiaomi / Redmi / POCO: also allow **Autostart** for the app.
2. If the home screen shows a "Your alarms may not ring" banner, tap its button and allow what
   it asks.
3. **Main test:** create an alarm **2 minutes from now** (task Math), save, press the power
   button to lock the phone, put it down and wait.
   - ✅ The alarm editor opens as a sheet, and the time is set with a wheel like on the iPhone:
     scroll the hour, the minutes and AM/PM; the row in the grey band is the time.
   - ✅ It rings at the right minute, the screen turns on and shows "Time to get up" full
     screen over the lock screen, in the app's look: morning sky, a sun behind dark hills, the
     big time, and an orange **Start the task** button.
   - ✅ There's no "Stop" or "Snooze" button, only "Start the task".
   - ✅ Tap it and do the sums. The alarm keeps ringing loud and vibrating while you solve.
   - ✅ Stop touching the phone for 30 seconds: you're back on the ringing screen ("You stopped,
     so you start over.") and have to start the sums again.
   - ✅ Finish the sums: it stops for good and shows "You're up".
4. **Wake-up check:** wait 5 minutes after finishing. ✅ "Still up?" rings (same look, with an
   **Answer** button); it keeps ringing while you answer the one sum, and stops once it's right.
5. **Each task once** (the "Test wake-up" button in an alarm rings 15 seconds later, so lock the
   phone right after tapping it). ✅ The "Test alarm set" message is a dark dialog with a blue
   **OK**, like on the iPhone (not white with a teal button). Then:
   - ✅ Memory: repeat the lit tiles.
   - ✅ Shake: shake until the bar is full. Also put the phone flat on a table for a few seconds
     during the Shake task: the counter must **not** go up from the alarm's vibration alone.
     (The emulator can't vibrate, so I couldn't check this.)
   - ✅ **Scan:** first open the alarm, choose Scan, tap **Register a code** and scan your
     printed code. Then test: the alarm only stops when you scan **that** code.
6. **Restart test:** set an alarm 3 minutes ahead, restart the phone, don't open the app.
   ✅ It still rings.
7. **App closed test:** set an alarm 2 minutes ahead, then swipe the app away from the recent
   apps list. ✅ It still rings.
8. **Phone in use test:** tap "Test wake-up" in an alarm, then open another app (for example
   the browser) and keep the phone unlocked. After 15 seconds the alarm shows as a notification at
   the top of the screen instead of full screen. ✅ Tapping its **Start the task** button opens
   the ringing screen. (This button did nothing before the fix; see `docs/PROGRESS.md`.)

9. **iPhone (Expo Go preview), 5 minutes:** on the laptop run `npm start`, scan the QR code
   with an iPhone's camera (Expo Go installed, same Wi-Fi). ✅ The app opens, the welcome screens
   show, and in an alarm "Test wake-up" opens the ringing screen and the task straight away.
   (I couldn't test an iPhone from Windows. Expo Go worked on the Android emulator, nothing
   iPhone-specific changed, and the preview mode is covered by the app tests.)

If something doesn't work, write down the phone model, the Android version (Settings → About
phone) and what happened, and send me a message with it.

## 5. Merge the pull request (after step 4 worked), then update the online server

On the pull request page from step 1: check the **CI** check is green, then click
**Merge pull request** → **Confirm merge**. GitHub can then delete the `android-alarms`
branch for you (the button appears after merging).

**Right after merging (5 minutes):** the server on Render still runs the old code from `main`.
The new code (in the merged pull request) also saves the "Still up?" result. Until it's
deployed, the check still rings, but the result is not saved and "Your mornings" shows no
"Wake-up checks passed" row.

1. Log in at **https://dashboard.render.com** and open the **wakeup-alarm** service.
2. If Auto-Deploy is on, a new deploy of the merge commit starts by itself; wait until it says
   **Live** (a few minutes). If nothing started, click **Manual Deploy → Deploy latest commit**.
3. Check it works: open **https://wakeup-alarm.onrender.com/api/health** in the browser. It
   should show `{"ok":true,"database":true}` (the first visit can take up to a minute).
4. On the phone, do a test wake-up, answer the "Still up?" check 5 minutes later, and open
   "Your mornings": ✅ it shows "Wake-up checks passed".
