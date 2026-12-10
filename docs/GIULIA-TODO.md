# Things only Giulia can do

Everything else is done and written down in `docs/PROGRESS.md`. These need you (a browser login,
a real phone, or a decision only you can make), **in this order**. None of them needs a password
typed into a terminal, a payment, or a Windows admin prompt.

The first round (pull request #1, `android-alarms`) is merged. This list is for the second one:
the branch **`better-tasks`** (the Colors task instead of Scan, and fuller Math sums).

> ⚠️ **Don't share the new APK yet.** The online server only learns the new "colors" task after
> you merge the pull request **and** Render shows the new deploy as **Live** (steps 2 and 3).
> Until then it refuses every Colors wake-up, and the app doesn't send a refused wake-up again,
> so those mornings would be missing from "Your mornings" for good. Share the APK in step 4.

## 1. Open the pull request (5 minutes, in the browser)

The GitHub command-line tool (`gh`) isn't installed, so I couldn't open it myself.

1. Go to **https://github.com/giulia-efrem/MSA/pull/new/better-tasks** (logged in to GitHub).
2. Check that it says **base: `main`** ← **compare: `better-tasks`**.
3. Title: `Colors task instead of Scan, fuller Math sums`
4. Description: copy everything between the two lines below.

---

Better wake-up tasks. Full diary in `docs/PROGRESS.md` ("Round 3").

**What changes**
- **New task: Colors** (a Stroop test). A color word, like PINK, is written in a different ink
  color; you tap the color of the ink, not the word. Easy 5 rounds, medium 8, hard 10, and on
  hard each round says either "Tap the ink color" or "Tap the word". A wrong tap shakes the
  screen, vibrates and takes you back one round. Four sunrise colors (yellow, blue, purple,
  pink), checked with a color-blindness simulation (no red and green pair), with each color's
  name on its button and TalkBack labels that say the word and the ink color.
- **Scan is gone:** the task, the "Register a code" sheet, the camera code and the `expo-camera`
  package with its plugin. The app no longer asks for the camera. Privacy page, README and the
  fallback rules are updated.
- **Old data:** alarms and settings saved with "scan" turn into "colors" when the app starts
  (with tests). Old wake-ups keep "scan" and still show as "Scan a code" on "Your mornings".
- **Math:** easy has + and −, medium +, − and ×, hard two-step sums with × and ÷ (like
  `12 × 7 − 15`, `96 ÷ 8 + 23`, divisions always exact). Every answer is a whole number above 0,
  and the number of sums is the same as before. "Still up?" is still one easy sum. TalkBack says
  "minus", "times" and "divided by".
- **Server:** accepts "colors", and "scan" stays valid for old wake-ups (4 new tests, version
  1.2.0).
- `react-native` 0.88.1 → 0.88.2 (asked for by `expo-doctor`).

**After merging:** wait until Render shows the new deploy as **Live** before sharing the new APK.
Until then the online server refuses Colors wake-ups.

**Tested:** 120 app tests, 26 server tests, types, lint, expo-doctor 20/20.
On the Android emulator with a local release build, the screen locked before every ring:
Colors at easy, medium and hard (a wrong tap went back one round each time, hard mixed
"Tap the word" and "Tap the ink color"), Math at easy, medium and hard, and a real 9:18 PM alarm
with Colors plus the "Still up?" check (one easy sum). Screenshots 36 to 51 in `docs/screenshots/`.
The APK no longer asks for the camera.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

5. Click **Create pull request**.
6. At the bottom of the pull request, the **CI** check should turn green within about 5 minutes.
   If it's red, click "Details" to see which step failed.

## 2. Merge the pull request

On the pull request page: check the **CI** check is green, then click **Merge pull request** →
**Confirm merge**. GitHub can then delete the `better-tasks` branch for you.

## 3. Wait until Render shows the new server as Live (5 minutes)

The server on Render deploys from `main`, so only now does it get the new code.

1. Log in at **https://dashboard.render.com** and open the **wakeup-alarm** service.
2. If Auto-Deploy is on, a new deploy of the merge commit starts by itself. If nothing started,
   click **Manual Deploy → Deploy latest commit**.
3. Wait until the deploy at the top of the list says **Live** (green), and check its commit is
   the merge of `better-tasks` ("Merge pull request #2 ..." or similar).
4. Open **https://wakeup-alarm.onrender.com/api/health** in the browser. It should show
   `{"ok":true,"database":true}` (the first visit can take up to a minute).

## 4. Only now: share the new Android app

<!-- APK-LINK -->
APK download page (EAS cloud build of `better-tasks`): **(link added when the build is finished)**

Send this link to the teammates with Android phones, together with the install steps in
`README.md` ("Download the Android app"). The page has an **Install** button (on a phone) and a
download link, kept for about two weeks. A newer APK installs over the old one and keeps the
alarms: alarms that used Scan become Colors by themselves.

On the emulator: it has the app I built on the laptop. To install the cloud APK there, uninstall
the app first (Android refuses to update it, because the two are signed differently).

## 5. Real-phone test of the new tasks (on a teammate's Android phone, about 10 minutes)

The emulator can't show everything a real phone does (real vibration, real sleep). Do this on a
real Android phone with the APK from step 4:

1. If the phone had the old app with a **Scan** alarm: ✅ after the update the alarm shows the
   Colors icon (a palette), and Settings → Default task shows Colors.
2. In an alarm choose **Colors**, difficulty **Hard**, and tap **Test wake-up**. Lock the phone.
   ✅ It rings after 15 seconds; tap **Start the task**.
   - ✅ The word is in a different color than it says, and the four buttons say their color.
   - ✅ Some rounds say "Tap the **word**": then tap the button of the color the word names.
   - ✅ Tap a wrong color on purpose: the screen shakes, the phone **vibrates**, and the
     progress goes back one bar.
   - ✅ After 10 right rounds it stops and shows "You're up".
3. **Math, Hard:** ✅ sums like `12 × 7 − 15` or `96 ÷ 8 + 23`; the alarm stops after 3 sums.
4. Ask someone who is color-blind (if you know someone) to try Colors once: ✅ the four ink
   colors look different to them.
5. If you know TalkBack: turn it on, start a Colors test. ✅ It reads "Tap the ink color. The word
   Pink, in blue ink." and each button's color.

If something doesn't work, write down the phone model, the Android version (Settings → About
phone) and what happened, and send me a message with it.

## Still from the first round (if you haven't done it yet)

The full real-phone test from the first round (restart test, app closed, phone in use, "Still up?"
check, battery settings for Samsung and Xiaomi) is in the git history of this file
(`git show 0e9b205:docs/GIULIA-TODO.md`, section 4). Nothing in it changed, except that the Scan
step is now the Colors test above.
