// Screenshots Office pages from a running mock-mode dev server and reports console errors.
//   start the server with the "office-mock" preview (NEXT_PUBLIC_OFFICE_MOCK=1, port 3001), then:
//   node scripts/capture-office.mjs --out <folder> [--width 1280] [--height 800] [--full] /transactions /users ...
// With no routes it captures every Office page. Writes <folder>/<route>-<width>.png and prints "route: N console errors".
import { chromium } from "@playwright/test"
import fs from "node:fs"
import path from "node:path"

const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf(`--${name}`); if (i === -1) return def; const v = args[i + 1]; args.splice(i, 2); return v }
const out = opt("out", "office-shots")
const width = Number(opt("width", "1280"))
const height = Number(opt("height", width <= 400 ? "812" : width <= 800 ? "1024" : "800"))
const full = (() => { const i = args.indexOf("--full"); if (i === -1) return false; args.splice(i, 1); return true })()
const base = process.env.OFFICE_URL || "http://localhost:3001"

const appDir = path.resolve("office/app")
function walk(dir, rel = "") {
  const res = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) res.push(...walk(path.join(dir, e.name), `${rel}/${e.name}`))
    else if (e.name === "page.tsx") res.push(rel || "/")
  }
  return res
}
const routes = args.length ? args : walk(appDir).filter((r) => !r.startsWith("/auth")).map((r) => r.replace(/\[[^\]]+\]/g, "sample")).sort()
const IGNORE = [/favicon/i, /Failed to load resource/i, /ERR_NAME_NOT_RESOLVED/i, /ERR_INTERNET_DISCONNECTED/i]

fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width, height } })
let failed = 0
for (const route of routes) {
  const page = await ctx.newPage()
  const errors = []
  page.on("console", (m) => { if (m.type() === "error" && !IGNORE.some((r) => r.test(m.text()))) errors.push(m.text().slice(0, 200)) })
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)))
  try {
    await page.goto(base + route, { waitUntil: "domcontentloaded", timeout: 90000 })
    await page.waitForLoadState("networkidle")
    await page.waitForTimeout(700)
    // the page scrolls inside <main>; with --full the scroll area is expanded so the screenshot shows all of it
    if (full) await page.addStyleTag({ content: "html,body,#__next,main{height:auto!important;overflow:visible!important} main{max-height:none!important}" })
    const file = path.join(out, `${route === "/" ? "home" : route.slice(1).replace(/\//g, "__")}-${width}.png`)
    await page.screenshot({ path: file, fullPage: full })
    console.log(`${route}: ${errors.length} console errors${errors.length ? "\n  " + errors.join("\n  ") : ""}`)
    if (errors.length) failed++
  } catch (e) {
    failed++
    console.log(`${route}: FAILED ${String(e).slice(0, 160)}`)
  }
  await page.close()
}
await browser.close()
process.exit(failed ? 1 : 0)
