// Draws the app icon, launch mark, Android icons and favicon from the four-circle mark (design card BrandAssets).
//   node design-system/scripts/build-app-icons.mjs
// Run it after changing the mark or the brand colour, then rebuild the native apps: icons are compiled in.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "@playwright/test"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const out = path.join(root, "mobile/assets/images")
const web = path.join(root, "mobile/public/icons")
const src = path.join(root, "design-system/assets/AppIcon")
const brand = JSON.parse(fs.readFileSync(path.join(root, "design-system/tokens.json"), "utf8")).color.tokens.find((t) => t.name === "brand").value

/** The mark centred on a square; `share` is how much of the side it takes. */
const art = ({ size, share, fill, bg, round = 0 }) => {
  const k = (size * share) / 1074
  const at = (size - size * share) / 2
  const dots = [[256, 256], [818, 256], [256, 818], [818, 818]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="256"/>`).join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg ? `<rect width="${size}" height="${size}" rx="${round}" fill="${bg}"/>` : ""}${fill ? `<g fill="${fill}" transform="translate(${at} ${at}) scale(${k})">${dots}</g>` : ""}</svg>`
}
const FILES = {
  icon: { size: 1024, share: 0.5, fill: "#FFFFFF", bg: brand },
  "splash-icon": { size: 1024, share: 0.98, fill: brand },
  // Android masks the outer third, so the mark stays well inside the central 66%.
  "android-icon-foreground": { size: 1024, share: 0.36, fill: "#FFFFFF" },
  "android-icon-background": { size: 1024, share: 0, bg: brand },
  "android-icon-monochrome": { size: 1024, share: 0.36, fill: "#FFFFFF" },
  "notification-icon": { size: 96, share: 0.84, fill: "#FFFFFF" },
  favicon: { size: 96, share: 0.56, fill: "#FFFFFF", bg: brand, round: 22 },
  // The web app on a home screen (mobile/public/manifest.json). iPhone rounds the corners itself.
  "apple-touch-icon": { size: 180, share: 0.5, fill: "#FFFFFF", bg: brand, web: true },
  "web-192": { size: 192, share: 0.52, fill: "#FFFFFF", bg: brand, round: 42, web: true },
  "web-512": { size: 512, share: 0.52, fill: "#FFFFFF", bg: brand, round: 112, web: true },
  // Android cuts this one to its own shape, so it is full-bleed with the mark well inside.
  "web-maskable-512": { size: 512, share: 0.4, fill: "#FFFFFF", bg: brand, web: true },
}

const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}).catch(() => chromium.launch({ channel: "chrome" }))
for (const [name, spec] of Object.entries(FILES)) {
  const svg = art(spec)
  const page = await browser.newPage({ viewport: { width: spec.size, height: spec.size } })
  await page.setContent(`<body style="margin:0">${svg.replace("<svg ", '<svg style="display:block" ')}</body>`)
  fs.mkdirSync(web, { recursive: true })
  await page.screenshot({ path: path.join(spec.web ? web : out, `${name}.png`), omitBackground: true })
  fs.mkdirSync(src, { recursive: true })
  if (!spec.web) fs.writeFileSync(path.join(src, `${name}.svg`), svg + "\n")
  await page.close()
}
await browser.close()
console.log(`app icons: ${Object.keys(FILES).length}`)
