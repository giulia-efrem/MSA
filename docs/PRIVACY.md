# Privacy: what Wake-Up Alarm keeps, and where

Wake-Up Alarm is a student project. It has no accounts, no ads and no tracking. This page says, in
plain words, exactly what data exists and how to delete it.

## On your phone only

These stay on the phone and are never sent anywhere:

- **Your alarms**: time, days, label, task, difficulty, and the code you scan for the Scan task.
- **Your settings**: default task and difficulty, vibration on or off, whether you've seen the
  welcome screens.
- **Your location**, if you allow it. It is used to work out sunrise and sunset on the phone.
  It is only kept on the phone, together with the last weather.
- **Camera pictures**: none. The Scan task looks at the camera live to read a code. No photo is
  taken or saved.
- **Motion sensor**: only read while the Shake task is on screen.

## Sent to our server

The server (on Render, with a MongoDB database) keeps one entry per wake-up, so you can see
your stats on "Your mornings":

| What | Example |
| --- | --- |
| When you finished the task | 2026-11-24 at 06:05 (UTC) |
| Your local date | 2026-11-24 |
| The alarm time | 07:00 |
| Which task | Math |
| How long it took to get up | 95 seconds |
| Your sleep grade, if you gave one | 7 out of 10 |
| The wake-up check result, if there was one | passed |

That's all. No name, no email, no phone number, no location, no alarm labels, no scan codes.

Each phone gets a random id and a secret key the first time it talks to the server. Only that
key can read or change the phone's data, and the server stores only a scrambled version (a hash)
of the key. Every connection is encrypted (HTTPS).

## Sent to the weather service

To show the weather, the app asks [Open-Meteo](https://open-meteo.com) for the forecast at your
location, rounded to about 100 meters. Open-Meteo needs no account, and the app sends nothing
else. Without location permission there is no weather, and no request is made.

## Deleting your data

- **Everything on the server**: in the app, open Settings and tap **Delete my data**. This removes
  every wake-up and the phone's key from the server straight away. (It's also on "Your mornings".)
- **Everything on the phone**: uninstall the app.

## Questions

Ask Giulia or open an issue in the project's GitHub repository.
