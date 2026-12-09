// Draws the app icon (a rising sun over two dark purple hills) as SVG and turns it into the
// PNG files app.json uses. Run it again after changing a color or a shape:
//
//   npx -y -p @resvg/resvg-js@2.6.2 node scripts/make-icon.mjs
//
// It writes into assets/images/:
//   icon.png                      1024×1024, the full icon (iPhone, older Android, the store)
//   android-icon-foreground.png   adaptive icon, front layer: sun and hills, see-through sky
//   android-icon-background.png   adaptive icon, back layer: the night sky
//   android-icon-monochrome.png   adaptive icon for Android's "themed icons" (one color)
//   splash-icon.png               the picture on the splash screen
//   favicon.png                   48×48, for the web preview
// and the SVG sources into assets/icon-src/ so they can be opened in any browser.

import { mkdirSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const images = join(root, "assets", "images")
const sources = join(root, "assets", "icon-src")

// The app's colors (src/constants/theme.ts).
const NIGHT = "#10132B"
const DUSK = "#1A1E40"
const DAWN = "#FFB27A"
const HILL_BACK = "#3A2F6B" // dark purple, lit a little by the sun
const HILL_FRONT = "#231D49" // darker purple, closer to us

// ---------- Shapes, on a 1024×1024 canvas ----------
// Android shows the middle 72 of the icon's 108 units, and only the middle 66 are always
// visible (a circle 626 px wide). The sun sits inside that circle.
const SUN = { x: 512, y: 548, r: 150 }
const BACK_HILL = "M -40 640 C 140 560 300 548 470 600 C 600 640 700 690 1064 660 L 1064 1064 L -40 1064 Z"
const FRONT_HILL = "M -40 740 C 180 650 380 640 560 700 C 720 752 860 730 1064 690 L 1064 1064 L -40 1064 Z"

const svg = (body, defs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">` +
  `<defs>${defs}</defs>${body}</svg>\n`

// The night sky, with a warm glow where the sun comes up.
const skyDefs = `
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${NIGHT}"/>
    <stop offset="0.55" stop-color="${DUSK}"/>
    <stop offset="1" stop-color="#2A2350"/>
  </linearGradient>
  <radialGradient id="glow" cx="${SUN.x}" cy="${SUN.y + 40}" r="420" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${DAWN}" stop-opacity="0.45"/>
    <stop offset="0.45" stop-color="${DAWN}" stop-opacity="0.12"/>
    <stop offset="1" stop-color="${DAWN}" stop-opacity="0"/>
  </radialGradient>`
const sky = `<rect width="1024" height="1024" fill="url(#sky)"/><rect width="1024" height="1024" fill="url(#glow)"/>`

// The sun and the hills, on a see-through background.
const HALO = SUN.r + 90
const sunDefs = `
  <radialGradient id="sun" cx="0.5" cy="0.38" r="0.62">
    <stop offset="0" stop-color="#FFD3AE"/>
    <stop offset="1" stop-color="${DAWN}"/>
  </radialGradient>
  <radialGradient id="halo" cx="${SUN.x}" cy="${SUN.y}" r="${HALO}" gradientUnits="userSpaceOnUse">
    <stop offset="${(SUN.r / HALO).toFixed(3)}" stop-color="${DAWN}" stop-opacity="0.38"/>
    <stop offset="1" stop-color="${DAWN}" stop-opacity="0"/>
  </radialGradient>`
const landscape = `
  <circle cx="${SUN.x}" cy="${SUN.y}" r="${HALO}" fill="url(#halo)"/>
  <circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="url(#sun)"/>
  <path d="${BACK_HILL}" fill="${HILL_BACK}"/>
  <path d="${FRONT_HILL}" fill="${HILL_FRONT}"/>`

// One color only. Thin gaps keep the sun and the two hills apart.
const monoDefs = `
  <mask id="sunCut" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
    <rect width="1024" height="1024" fill="white"/>
    <path d="${BACK_HILL}" fill="black" stroke="black" stroke-width="36"/>
  </mask>
  <mask id="backCut" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
    <rect width="1024" height="1024" fill="white"/>
    <path d="${FRONT_HILL}" fill="black" stroke="black" stroke-width="36"/>
  </mask>`
const mono = `
  <circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="white" mask="url(#sunCut)"/>
  <path d="${BACK_HILL}" fill="white" mask="url(#backCut)"/>
  <path d="${FRONT_HILL}" fill="white"/>`

// The full icon is what Android shows inside its mask, so zoom in on the middle 72 of 108.
const zoom = (body) => `<g transform="translate(512 512) scale(1.5) translate(-512 -512)">${body}</g>`

// The splash picture: the same scene, fading into the splash's night color at the edges.
const splashDefs = `${sunDefs}
  <linearGradient id="fadeSides" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0.08" stop-color="black"/>
    <stop offset="0.3" stop-color="white"/>
    <stop offset="0.7" stop-color="white"/>
    <stop offset="0.92" stop-color="black"/>
  </linearGradient>
  <linearGradient id="fadeBottom" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0.72" stop-color="white"/>
    <stop offset="0.9" stop-color="black"/>
  </linearGradient>
  <mask id="fadeX" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
    <rect width="1024" height="1024" fill="url(#fadeSides)"/>
  </mask>
  <mask id="fadeY" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
    <rect width="1024" height="1024" fill="url(#fadeBottom)"/>
  </mask>`
const splash = `<g mask="url(#fadeY)"><g mask="url(#fadeX)">${landscape}</g></g>`

const files = {
  "icon.svg": svg(sky + zoom(landscape), skyDefs + sunDefs),
  "android-icon-foreground.svg": svg(landscape, sunDefs),
  "android-icon-background.svg": svg(sky, skyDefs),
  "android-icon-monochrome.svg": svg(mono, monoDefs),
  "splash-icon.svg": svg(splash, splashDefs),
}

// ---------- SVG to PNG ----------

// Finds @resvg/resvg-js: installed in the project, or the copy `npx -p` downloaded
// (its folder is on the PATH while the command runs).
function loadResvg() {
  const require = createRequire(import.meta.url)
  const places = [root, ...(process.env.PATH ?? "").split(process.platform === "win32" ? ";" : ":")]
  for (const place of places) {
    try {
      return createRequire(join(place, "..", "noop.js"))("@resvg/resvg-js")
    } catch {
      // not there, try the next one
    }
  }
  return require("@resvg/resvg-js")
}

const { Resvg } = loadResvg()

function render(svgText, width) {
  const resvg = new Resvg(svgText, { fitTo: { mode: "width", value: width }, background: "rgba(0,0,0,0)" })
  return resvg.render().asPng()
}

mkdirSync(sources, { recursive: true })
for (const [name, text] of Object.entries(files)) {
  writeFileSync(join(sources, name), text)
  writeFileSync(join(images, name.replace(".svg", ".png")), render(text, 1024))
  console.log(`assets/images/${name.replace(".svg", ".png")}`)
}
writeFileSync(join(images, "favicon.png"), render(files["icon.svg"], 48))
console.log("assets/images/favicon.png")
