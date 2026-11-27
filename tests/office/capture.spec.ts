import { test } from "@playwright/test"
import fs from "node:fs"
import path from "node:path"

// Review aid, not a test: OFFICE_SHOTS=<folder> npm run test:office -- capture writes a full-page screenshot of every Office page.
const out = process.env.OFFICE_SHOTS
const app = path.resolve(__dirname, "../../office/app")
function walk(dir: string, rel = ""): string[] {
  const res: string[] = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) res.push(...walk(path.join(dir, e.name), `${rel}/${e.name}`))
    else if (e.name === "page.tsx") res.push(rel || "/")
  }
  return res
}
const routes = walk(app).filter((r) => !r.startsWith("/auth")).map((r) => r.replace(/\[[^\]]+\]/g, "sample")).sort()

for (const route of routes) {
  test(`capture ${route}`, async ({ page }) => {
    test.skip(!out, "set OFFICE_SHOTS to capture")
    fs.mkdirSync(out!, { recursive: true })
    await page.goto(route, { waitUntil: "domcontentloaded", timeout: 90_000 })
    await page.waitForLoadState("networkidle")
    await page.waitForTimeout(800)
    await page.screenshot({ path: path.join(out!, (route === "/" ? "home" : route.slice(1).replace(/\//g, "__")) + ".png"), fullPage: true })
  })
}
