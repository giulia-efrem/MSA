// Makes the alarm sound: an original rising chime, written from scratch as numbers,
// so there are no copyright worries. Run it with:
//
//   node scripts/make-chime.js
//
// It writes assets/sounds/wakeup-chime.wav (16-bit mono WAV). The phone plays the file
// in a loop, so it starts and ends quietly and each round gets a little louder.

const fs = require("fs")
const path = require("path")

const RATE = 44100 // samples per second
const NOTE_GAP = 0.2 // seconds between two notes of a phrase
const RING_OUT = 1.1 // seconds a phrase rings out after its last note

// A major pentatonic run going up (C, D, E, G, A, C), which sounds bright and friendly.
const NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]
// Three phrases, each louder than the last: a gentle start, then properly awake.
const PHRASES = [0.4, 0.65, 0.95]

// One bell-like note: a few overtones that fade out at different speeds.
const PARTIALS = [
  { ratio: 1, level: 1, decay: 1.4 },
  { ratio: 2, level: 0.45, decay: 0.9 },
  { ratio: 3, level: 0.2, decay: 0.6 },
  { ratio: 4.2, level: 0.1, decay: 0.35 },
]

function bell(frequency, t) {
  if (t < 0) return 0
  const attack = Math.min(1, t / 0.006) // 6 ms soft start, no click
  let value = 0
  for (const p of PARTIALS) {
    value += p.level * Math.exp(-t / p.decay) * Math.sin(2 * Math.PI * frequency * p.ratio * t)
  }
  return attack * value
}

const phraseLength = NOTES.length * NOTE_GAP + RING_OUT
const total = Math.ceil(PHRASES.length * phraseLength * RATE)
const samples = new Float64Array(total)

PHRASES.forEach((loudness, phrase) => {
  const phraseStart = phrase * phraseLength
  NOTES.forEach((frequency, i) => {
    const start = phraseStart + i * NOTE_GAP
    // The last note of the last phrase is held a bit longer, like a final "ding".
    const end = Math.min(total, Math.ceil((start + RING_OUT + 0.8) * RATE))
    for (let n = Math.floor(start * RATE); n < end; n++) {
      samples[n] += loudness * 0.32 * bell(frequency, n / RATE - start)
    }
  })
})

// Fade the very end to silence so the loop restarts without a click, and soften peaks.
const fadeSamples = Math.floor(0.25 * RATE)
for (let n = 0; n < total; n++) {
  const fromEnd = total - n
  const fade = fromEnd < fadeSamples ? fromEnd / fadeSamples : 1
  samples[n] = Math.tanh(samples[n] * fade * 1.2) * 0.92
}

// WAV file: a 44-byte header, then the samples as 16-bit whole numbers.
const data = Buffer.alloc(total * 2)
for (let n = 0; n < total; n++) {
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[n])) * 32767), n * 2)
}
const header = Buffer.alloc(44)
header.write("RIFF", 0)
header.writeUInt32LE(36 + data.length, 4)
header.write("WAVE", 8)
header.write("fmt ", 12)
header.writeUInt32LE(16, 16) // size of the format block
header.writeUInt16LE(1, 20) // plain PCM
header.writeUInt16LE(1, 22) // mono
header.writeUInt32LE(RATE, 24)
header.writeUInt32LE(RATE * 2, 28) // bytes per second
header.writeUInt16LE(2, 32) // bytes per sample
header.writeUInt16LE(16, 34) // bits per sample
header.write("data", 36)
header.writeUInt32LE(data.length, 40)

const out = path.join(__dirname, "..", "assets", "sounds", "wakeup-chime.wav")
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, Buffer.concat([header, data]))
console.log(`Wrote ${path.relative(process.cwd(), out)} (${(total / RATE).toFixed(1)} s)`)
