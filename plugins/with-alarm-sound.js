// A tiny Expo config plugin: it copies our alarm sound into the Android app while it is
// being generated (npx expo prebuild / npx expo run:android / EAS Build).
//
// Why a plugin? The alarm library plays a bundled sound only from Android's res/raw folder,
// and the android/ folder is generated (never edited by hand), so the file has to be put
// there every time it's generated.
//
// Options (in app.json):
//   source: the .wav file in this project, for example "./assets/sounds/wakeup-chime.wav"
//   name:   the resource name the app asks for, lowercase letters, digits and _ only

const fs = require("fs")
const path = require("path")
const { withDangerousMod } = require("expo/config-plugins")

function withAlarmSound(config, { source, name } = {}) {
  if (!source || !name) throw new Error("with-alarm-sound needs a source and a name")
  if (!/^[a-z][a-z0-9_]*$/.test(name)) {
    throw new Error(`with-alarm-sound: "${name}" must use lowercase letters, digits and _ only`)
  }

  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const from = path.resolve(modConfig.modRequest.projectRoot, source)
      if (!fs.existsSync(from)) throw new Error(`with-alarm-sound: ${source} does not exist`)
      const rawFolder = path.join(modConfig.modRequest.platformProjectRoot, "app", "src", "main", "res", "raw")
      fs.mkdirSync(rawFolder, { recursive: true })
      fs.copyFileSync(from, path.join(rawFolder, `${name}${path.extname(from)}`))
      return modConfig
    },
  ])
}

module.exports = withAlarmSound
