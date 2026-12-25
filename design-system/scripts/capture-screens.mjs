// Screenshots of every page of the customer, Seller and Office apps at laptop, tablet and phone widths, taken from the
// real apps running on this machine. Output: design-system/screens/ (generated, gitignored) plus manifest.json, which
// the viewer's "Screens" pages read.
//
//   npm run design:screens                     everything
//   npm run design:screens -- seller           customer | seller | seller-food | seller-mart | seller-expert | office
//   npm run design:screens -- office --only=merchants   only screens whose id contains the text (for re-shooting)
//
// The database is live, so nothing here may reach a real backend. The apps are started with placeholder Supabase and API
// addresses, Seller and Office run in their mock mode, the customer app is answered from fixtures/customer.mjs, and the
// browser can only resolve this machine plus the font and flag hosts. Every other request is refused.
import { chromium } from "@playwright/test"
import { spawn } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import * as customer from "./fixtures/customer.mjs"

const scripts = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(scripts, "../..")
const out = path.join(repo, "design-system/screens")

const WIDTHS = [
  { key: "laptop", width: 1440, height: 900, scale: 1 },
  { key: "tablet", width: 820, height: 1180, scale: 1, hasTouch: true },
  { key: "phone", width: 390, height: 844, scale: 2, hasTouch: true, isMobile: true },
]
const MAX_HEIGHT = 3200
const PUBLIC_HOSTS = ["flagcdn.com", "fonts.googleapis.com", "fonts.gstatic.com"]
// Placeholder backends for the apps. Nothing listens here; the browser answers these itself.
const FAKE_SUPABASE = "http://capture.localhost:54999" // the session key is sb-capture-auth-token
const FAKE_API = "http://localhost:54998"

const APPS = [
  { key: "customer", label: "Customer" },
  { key: "seller-food", label: "Seller · Food", app: "seller", qs: "as=store&line=food&role=owner", type: "store", line: "food" },
  { key: "seller-mart", label: "Seller · Mart", app: "seller", qs: "as=store&line=mart&role=owner", type: "store", line: "mart" },
  { key: "seller-expert", label: "Seller · Expert", app: "seller", qs: "as=expert&role=owner", type: "expert" },
  { key: "office", label: "Office" },
]

const args = process.argv.slice(2)
const only = args.find((a) => a.startsWith("--only="))?.slice(7)
const wanted = args.filter((a) => !a.startsWith("--"))
const selected = APPS.filter((a) => !wanted.length || wanted.includes(a.key) || wanted.includes(a.app))
if (!selected.length) {
  console.error(`Unknown app "${wanted.join(" ")}". Use: customer, seller, seller-food, seller-mart, seller-expert, office.`)
  process.exit(1)
}

// ---------- servers ----------

const children = []
const temps = []
const closers = []
function cleanup() {
  for (const c of children.splice(0)) {
    try { process.kill(-c.pid, "SIGTERM") } catch {}
  }
  for (const c of closers.splice(0)) c()
  for (const t of temps.splice(0)) fs.rmSync(t, { recursive: true, force: true })
}
process.on("exit", cleanup)
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { cleanup(); process.exit(130) })

const freePort = () => new Promise((resolve) => {
  const s = net.createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)) })
})

async function waitFor(url, child, log, ms = 240_000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (child && child.exitCode !== null) break
    try { const r = await fetch(url, { signal: AbortSignal.timeout(120_000) }); if (r.status < 500) return r } catch {}
    await new Promise((r) => setTimeout(r, 700))
  }
  throw new Error(`Server did not answer at ${url}\n${log().slice(-3000)}`)
}

function run(cmd, cmdArgs, cwd, env) {
  let log = ""
  const child = spawn(cmd, cmdArgs, { cwd, env: { ...process.env, ...env }, detached: true, stdio: ["ignore", "pipe", "pipe"] })
  child.stdout.on("data", (d) => (log += d))
  child.stderr.on("data", (d) => (log += d))
  children.push(child)
  return { child, log: () => log }
}

/** A Next app in mock mode. An already running mock server of the same app is reused (Next allows one per folder). */
const nextServers = {}
function nextApp(name, mockVar) {
  return (nextServers[name] ??= (async () => {
    const dir = path.join(repo, name)
    try {
      const lock = JSON.parse(fs.readFileSync(path.join(dir, ".next/dev/lock"), "utf8"))
      process.kill(lock.pid, 0)
      const html = await (await fetch(lock.appUrl + "/login", { signal: AbortSignal.timeout(120_000) })).text()
      if (!html.includes("/dev-mock.js")) throw Object.assign(new Error(`A ${name} dev server is running at ${lock.appUrl} without mock mode. Stop it and run this again.`), { fatal: true })
      console.log(`${name}: using the mock server already running at ${lock.appUrl}`)
      return lock.appUrl
    } catch (e) {
      if (e.fatal) throw e
    }
    const port = await freePort()
    const url = `http://localhost:${port}`
    const s = run("npx", ["next", "dev", "-p", String(port)], dir, {
      [mockVar]: "1",
      NEXT_PUBLIC_SUPABASE_URL: FAKE_SUPABASE,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "capture",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "capture",
      NEXT_PUBLIC_API_URL: FAKE_API,
      NEXT_PUBLIC_SELLER_URL: url,
      NEXT_TELEMETRY_DISABLED: "1",
    })
    console.log(`${name}: starting on ${url}`)
    await waitFor(url + "/dev-mock.js", s.child, s.log)
    return url
  })())
}

/** The customer app as a static web build with placeholder backends, served from a temporary folder. */
async function customerApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ciuna-screens-"))
  temps.push(dir)
  console.log("customer: building the web app (takes a minute or two)")
  const s = run("npx", ["expo", "export", "--platform", "web", "--output-dir", dir, "--clear"], path.join(repo, "mobile"), {
    EXPO_NO_DOTENV: "1",
    EXPO_NO_TELEMETRY: "1",
    EXPO_PUBLIC_DEV_USE_LOCALHOST: "1",
    EXPO_PUBLIC_API_URL: FAKE_API,
    EXPO_PUBLIC_APP_URL: FAKE_API,
    EXPO_PUBLIC_SUPABASE_URL: FAKE_SUPABASE,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "capture",
    EXPO_PUBLIC_SUPABASE_ANON_KEY: "capture",
    CI: "1",
  })
  const code = await new Promise((resolve) => s.child.on("exit", resolve))
  if (code !== 0) throw new Error(`expo export failed\n${s.log().slice(-4000)}`)
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ttf": "font/ttf", ".woff2": "font/woff2", ".ico": "image/x-icon" }
  const server = http.createServer((req, res) => {
    let file = path.join(dir, decodeURIComponent(new URL(req.url, "http://x").pathname))
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dir, "index.html")
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" })
    fs.createReadStream(file).pipe(res)
  })
  const port = await freePort()
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve))
  closers.push(() => { server.closeAllConnections(); server.close() })
  return `http://localhost:${port}`
}

// ---------- the browser lockdown ----------

// The logo lives in the project's public storage; the bundled copy answers for it.
const brandLogo = path.join(repo, "mobile/assets/images/ciuna-logo.svg")
/** Every request goes through here. Only the app itself and public font and flag hosts get through. */
async function lockDown(context, origin, state) {
  await context.route("**/*", async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.protocol === "data:" || url.protocol === "blob:") return route.continue()
    if (url.origin === origin) {
      if (url.pathname === "/dev-mock.js" && state.devMock !== undefined) {
        const body = await state.devMock(route)
        return route.fulfill({ contentType: "text/javascript", body })
      }
      return route.continue()
    }
    if (PUBLIC_HOSTS.includes(url.hostname) && req.method() === "GET") return route.continue()
    if (url.pathname.endsWith("/storage/v1/object/public/brand/Ciuna.svg")) return route.fulfill({ path: brandLogo, contentType: "image/svg+xml" })
    const fake = url.origin === FAKE_SUPABASE || url.origin === FAKE_API
    const headers = { "access-control-allow-origin": origin, "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "content-range" }
    if (fake && req.method() === "OPTIONS") return route.fulfill({ status: 204, headers })
    if (fake && state.respond) {
      const hit = state.respond(req.method(), req.url(), req.postData())
      if (hit) return route.fulfill({ status: hit.status, headers: { ...headers, "content-range": "0-0/0" }, contentType: "application/json", body: JSON.stringify(hit.body) })
      state.unanswered.add(`${req.method()} ${url.pathname}`)
      return route.fulfill({ status: 404, headers, contentType: "application/json", body: JSON.stringify({ error: "NO_FIXTURE" }) })
    }
    state.blocked.add(url.host)
    return route.abort()
  })
  // Sockets are not requests: the app's own (hot reload) connects, every other one stays silent and unconnected.
  await context.routeWebSocket(/.*/, (ws) => {
    if (new URL(ws.url()).host === new URL(origin).host) ws.connectToServer()
  })
}

// ---------- what to capture ----------

function pages(dir, match, rel = "") {
  const res = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) res.push(...pages(path.join(dir, e.name), match, rel ? `${rel}/${e.name}` : e.name))
    else if (match.test(e.name)) res.push({ rel: rel ? `${rel}/${e.name}` : e.name, file: path.join(dir, e.name) })
  }
  return res.sort((a, b) => a.rel.localeCompare(b.rel))
}
const stripGroups = (p) => p.replace(/\([^)]*\)\/?/g, "")
const slug = (s) => s.replace(/^\//, "").replace(/[\[\]]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "home"
const words = (s) => { const t = s.replace(/\[[^\]]+\]/g, "record").replace(/[-_]/g, " ").replace(/\//g, " · ").trim(); return t ? t[0].toUpperCase() + t.slice(1) : "Home" }

function customerScreens() {
  const P = customer.PARAMS
  const list = []
  const gaps = []
  for (const { rel, file } of pages(path.join(repo, "mobile/app"), /\.tsx$/)) {
    const name = rel.replace(/\.tsx$/, "")
    if (/(^|\/)(_layout|\+html)$/.test(name)) continue
    let route = stripGroups(name).replace(/(^|\/)index$/, "")
    const src = fs.readFileSync(file, "utf8")
    const skip = (reason) => gaps.push({ route: "/" + route, reason })
    if (name === "index") { skip("Start-up redirect, no screen of its own"); continue }
    if (name.startsWith("dev/")) { skip("Developer-only page"); continue }
    if (name === "auth/callback") { skip("Sign-in return step, only a spinner"); continue }
    if (src.split("\n").length < 30 && /return <Redirect/.test(src)) { skip("Redirects to another page"); continue }
    const signedOut = name.startsWith("auth/")
    const mode = name === "auth/welcome" ? "fresh" : signedOut ? "anon" : name === "pin" ? "pin" : "signed"
    const lines = route.startsWith("hub/[slug]") ? P["hub/[slug]"] : [null]
    for (const line of lines) {
      let url = route === "+not-found" ? "a-page-that-does-not-exist" : route
      if (line) url = url.replace("hub/[slug]", `hub/${line}`).replace("[vendor]", P.vendor[line]).replace("[productId]", P.productId[line]).replace("[category]", P.category[line])
      url = url
        .replace(/^experts\/c\/\[category\]/, `experts/c/${P.category.experts}`)
        .replace(/^experts\/(s|book)\/\[serviceId\]/, `experts/$1/${P.serviceId}`)
        .replace(/^experts\/\[slug\]/, `experts/${P.expertSlug}`)
        .replace(/^orders\/\[id\]/, `orders/${P.orderId}`)
        .replace(/^support\/\[id\]/, `support/${P.supportId}`)
        .replace(/^receipt\/\[kind\]\/\[id\]/, `receipt/${P.receipt.kind}/${P.receipt.id}`)
        .replace(/^pay\/\[transactionId\]/, `pay/${P.transactionId}`)
      if (url.includes("[")) { skip("No example value for its parameter; add one to PARAMS in fixtures/customer.mjs"); continue }
      if (name === "auth/verify") url += "?email=amara%40example.com&kind=login"
      const bare = route.replace(/^hub\/\[slug\]/, line ? `hub ${line}` : "hub")
      const group = line ? (line === "food" ? "Food" : "Mart")
        : /^auth\/|^pin/.test(name) ? "Sign in"
        : name.startsWith("(app)") ? "Tabs"
        : /^experts/.test(route) ? "Experts"
        : /^send|^recipients|^verification|^limits|^referrals/.test(route) ? "Send and money"
        : /^orders|^receipt/.test(route) ? "Orders and receipts"
        : /^profile|^addresses|^security|^notifications|^delete-account|^favourites|^legal/.test(route) ? "Account"
        : /^support/.test(route) ? "Support" : "Other"
      list.push({ id: slug(bare === "+not-found" ? "not-found" : bare), title: bare === "+not-found" ? "Page not found" : words(bare), group, route: "/" + url, mode })
    }
  }
  for (const s of customer.EXTRA_STATES) list.push({ id: s.id, title: s.title, group: s.group, route: s.path || s.route, mode: "signed", click: s.click, sheet: !!s.click, type: s.type })
  return { list, gaps }
}

/** Which Seller pages belong to one kind of merchant only (mirrors seller/components/shell/nav.ts). */
const SELLER_EXPERT_ONLY = ["bookings", "services", "availability"]
const SELLER_STORE_ONLY = ["orders", "catalog"]
function sellerScreens(app) {
  const list = []
  const gaps = []
  const ids = { "orders/[id]": "o1", "bookings/[id]": "o1", "catalog/[id]": "p1", "services/[serviceId]": "s1", "messages/[orderId]": "o1", "support/[id]": "11111111-1111-4111-8111-111111111111", "earnings/[id]": "e1" }
  const add = (route, extra) => {
    const first = route.split(/[/?]/)[0]
    const group = !first ? "Overview" : /^(login|register|forgot|onboarding|setup)/.test(first) ? "Getting started"
      : /^(orders|bookings|messages|availability)/.test(first) ? "Orders and messages"
      : /^(catalog|services)/.test(first) ? "Catalog and services"
      : /^(earnings|reviews)/.test(first) ? "Money and reviews" : "Settings and support"
    list.push({ id: slug(route), title: words(route.split("?")[0]), group, route: "/" + route, mode: "signed", ...extra })
  }
  for (const { rel, file } of pages(path.join(repo, "seller/app"), /^page\.tsx$/)) {
    const route = stripGroups(rel).replace(/(^|\/)page\.tsx$/, "")
    const first = route.split("/")[0]
    if (app.type === "store" ? SELLER_EXPERT_ONLY.includes(first) : SELLER_STORE_ONLY.includes(first)) continue
    const old = fs.readFileSync(file, "utf8").match(/\bredirect\("([^"]+)"\)/)
    if (old) { gaps.push({ route: "/" + route, reason: `Old address that redirects to ${old[1]}` }); continue }
    let url = route
    const param = Object.keys(ids).find((k) => route === k)
    if (param) url = route.replace(/\[[^\]]+\]/, ids[param])
    if (url.includes("[")) { gaps.push({ route: "/" + route, reason: "No example id for this page; add one in sellerScreens()" }); continue }
    add(url, { id: slug(route), title: words(route), mode: rel.startsWith("(auth)") ? "anon" : "signed" })
  }
  const sheet = (route, id, title) => add(route, { id, title, sheet: true })
  if (app.type === "store") {
    sheet("orders?open=o1", "orders-open", "Orders, record open")
  } else {
    sheet("bookings?open=o1", "bookings-open", "Bookings, record open")
    sheet("services?open=s1", "services-open", "Services, record open")
  }
  sheet("reviews?open=r1", "reviews-open", "Reviews, record open")
  sheet("earnings/payouts?open=po1", "payouts-open", "Payouts, record open")
  sheet("earnings/statement?item=e1", "statement-open", "Statement, record open")
  sheet("settings?tab=team&open=u1", "team-open", "Team, record open")
  sheet("settings?tab=business&section=payouts&open=pm1", "payout-method-open", "Payout methods, record open")
  for (const [section, title] of [["profile", "Business profile"], ["verification", "Verification"], ["payouts", "Payout methods"], ["fulfilment", "Fulfilment"], ["security", "Security"]]) {
    if (section === "fulfilment" && app.type !== "store") continue
    add(`settings?tab=business&section=${section}`, { id: `settings-${section}`, title: `Settings · ${title}` })
  }
  add("settings?tab=team", { id: "settings-team", title: "Settings · Team" })
  add("settings?tab=notifications", { id: "settings-alerts", title: "Settings · Alerts" })
  return { list, gaps }
}

const OFFICE_IDS = { "merchants/[id]": "m1", "experts/profiles/[id]": "x1", "products/[id]/edit": "p1", "finance/merchants/[id]": "m1", "transactions/[id]": "CIU-SEND2000" }
function officeScreens() {
  const list = []
  const gaps = []
  const groupOf = (route) => /^(users|kyc|compliance|transactions|assistant|support|deletions|announcements)/.test(route) ? "Operations"
    : /^(marketplace|catalog-review|bookings|reviews|food|mart|categories|cities|products|orders)/.test(route) ? "Marketplace"
    : /^(merchants|kyb|experts|audit)/.test(route) ? "Merchants"
    : /^(finance|fees|referrals|analytics)/.test(route) ? "Finance"
    : /^(rates|approvals|limits|home-slides|settings)/.test(route) ? "Settings" : "Overview and access"
  for (const { rel, file } of pages(path.join(repo, "office/app"), /^page\.tsx$/)) {
    const route = stripGroups(rel).replace(/(^|\/)page\.tsx$/, "")
    if (!route) { gaps.push({ route: "/", reason: "Redirects to the dashboard or sign in" }); continue }
    const src = fs.readFileSync(file, "utf8")
    if (src.split("\n").length < 20 && /redirect\(|router\.replace\(/.test(src)) { gaps.push({ route: "/" + route, reason: "Redirects to another page" }); continue }
    const url = route.replace(/\[[^\]]+\]/, OFFICE_IDS[route] || "$&")
    if (url.includes("[")) { gaps.push({ route: "/" + route, reason: "No example id for this page; add one to OFFICE_IDS" }); continue }
    const open = { id: slug(route), title: words(route), group: groupOf(route), route: "/" + url, mode: route.startsWith("auth/") ? "anon" : "signed" }
    list.push(open)
    // A second shot with the first record open, when the page has a list of records.
    if (!route.includes("[") && !/(^|\/)new$/.test(route)) list.push({ ...open, id: `${open.id}-open`, title: `${open.title}, record open`, sheet: true, click: "row", optional: true })
  }
  return { list, gaps }
}

// ---------- capture ----------

const officeFixtures = path.join(scripts, "fixtures/office.js")
function contextState(app, mode) {
  const state = { blocked: new Set(), unanswered: new Set() }
  if (app.key === "customer") state.respond = customer.respond
  else if (mode === "anon") {
    state.devMock = async () => "" // signed out: no mock session
    state.respond = (method, url) => ({ status: 200, body: url.includes("/auth/v1/") ? {} : [] })
  } else {
    state.respond = () => null // the mock answers inside the page; anything that slips past it gets a 404 here
    // The production server drops an idle connection now and then; asking again is enough.
    if (app.key === "office") state.devMock = async (route) => (await (await route.fetch({ maxRetries: 3 })).text()) + "\n" + fs.readFileSync(officeFixtures, "utf8")
  }
  return state
}

async function newContext(browser, app, w, mode, origin) {
  const context = await browser.newContext({ viewport: { width: w.width, height: w.height }, deviceScaleFactor: w.scale, hasTouch: !!w.hasTouch, isMobile: !!w.isMobile, locale: "en-GB", timezoneId: "Europe/Moscow", serviceWorkers: "block", reducedMotion: "reduce" })
  const state = contextState(app, mode)
  await lockDown(context, origin, state)
  if (app.key === "customer") {
    await context.addInitScript(({ mode, session, userId }) => {
      if (mode !== "fresh") localStorage.setItem("ciuna_welcome_seen_v1", "1")
      if (mode === "signed" || mode === "pin") localStorage.setItem("sb-capture-auth-token", JSON.stringify(session))
      if (mode === "pin") localStorage.setItem(`ciuna_pin_${userId}`, "capture")
    }, { mode, session: customer.session, userId: customer.USER_ID })
  }
  return { context, state }
}

async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {})
  await page.waitForFunction(() => document.body.innerText.trim().length > 0 && !document.querySelector('.animate-pulse, .animate-spin, [aria-busy="true"], [role="progressbar"]:not([aria-valuenow])'), null, { timeout: 8000 }).catch(() => {})
  await page.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {})
  await page.waitForTimeout(700)
}

/** How much taller the window has to be for the page (or its scrolling panel) to show in full. */
const hidden = () => {
  let extra = document.documentElement.scrollHeight - window.innerHeight
  for (const el of document.querySelectorAll("*")) {
    if (el.clientHeight < 200 || el.scrollHeight - el.clientHeight <= extra) continue
    const o = getComputedStyle(el).overflowY
    if (o === "auto" || o === "scroll") extra = el.scrollHeight - el.clientHeight
  }
  return Math.max(0, extra)
}

async function shoot(context, app, screen, w, origin) {
  const page = await context.newPage()
  const errors = []
  // Next's development build sometimes fails its own timing measure; that is not a fault of the page.
  page.on("pageerror", (e) => { if (!/negative time stamp/.test(e.message)) errors.push(e.message.split("\n")[0]) })
  try {
    let url = origin + screen.route
    if (app.app === "seller") url += (url.includes("?") ? "&" : "?") + app.qs
    await page.goto(url, { waitUntil: "load", timeout: 180_000 })
    await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" })
    await settle(page)
    if (screen.type) {
      await page.locator("input:visible").first().fill(screen.type)
      await settle(page)
    }
    const landed = new URL(page.url()).pathname // before any click, which may move on to the record's own page
    if (screen.click) {
      const target = screen.click === "row"
        ? page.locator('main tbody tr[aria-haspopup="dialog"]:visible').first() // the other tabs are loaded too, hidden
        : page.getByText(screen.click, { exact: false }).first()
      if (!(await target.count())) return { none: screen.optional ? "optional" : "Nothing to open" }
      await target.click({ position: screen.click === "row" ? { x: 8, y: 12 } : undefined, timeout: 8000 })
      await settle(page)
      if (screen.click === "row" && !(await page.locator('[role="dialog"]').count())) return { none: "optional" }
    }
    const info = await page.evaluate(() => ({
      text: document.body.innerText.trim(),
      wide: document.documentElement.scrollWidth - window.innerWidth,
      dialog: !!document.querySelector('[role="dialog"], [aria-modal="true"]'),
    }))
    const warnings = []
    if (info.text.length < 5) warnings.push("blank page")
    const bad = info.text.match(/Something went wrong|Application error|Unhandled Runtime Error|Could not load[^\n]*|Couldn.t load[^\n]*|Failed to load[^\n]*|This page could not be found/i)
    if (bad) warnings.push(bad[0].slice(0, 80))
    if (info.wide > 1) warnings.push(`scrolls sideways by ${info.wide}px`)
    if (errors.length) warnings.push(`script error: ${errors[0].slice(0, 120)}`)
    const asked = new URL(url).pathname.replace(/\/$/, "") || "/"
    const got = landed.replace(/\/$/, "") || "/"
    const redirected = got !== asked && !/not-exist/.test(asked) ? got : null
    if (!screen.sheet && !info.dialog) {
      for (let i = 0; i < 2; i++) {
        const extra = await page.evaluate(hidden)
        const height = Math.min(MAX_HEIGHT, page.viewportSize().height + extra)
        if (extra < 2 || height === page.viewportSize().height) break
        await page.setViewportSize({ width: w.width, height })
        await page.waitForTimeout(350)
      }
    }
    const file = `${app.key}/${screen.id}.${w.key}.jpg`
    await page.screenshot({ path: path.join(out, file), type: "jpeg", quality: 74 })
    return { file, warnings, redirected }
  } catch (e) {
    return { failed: e.message.split("\n")[0].slice(0, 200) }
  } finally {
    await page.close()
  }
}

async function captureApp(browser, app, origin) {
  const { list, gaps } = app.key === "customer" ? customerScreens() : app.key === "office" ? officeScreens() : sellerScreens(app)
  const screens = list.filter((s) => !only || s.id.includes(only))
  const dir = path.join(out, app.key)
  if (!only) fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const results = new Map(screens.map((s) => [s.id, {}]))
  const blocked = new Set()
  const unanswered = new Set()
  await Promise.all(WIDTHS.map(async (w) => {
    const contexts = {}
    for (const screen of screens) {
      contexts[screen.mode] ??= await newContext(browser, app, w, screen.mode, origin)
      results.get(screen.id)[w.key] = await shoot(contexts[screen.mode].context, app, screen, w, origin)
    }
    for (const c of Object.values(contexts)) {
      c.state.blocked.forEach((h) => blocked.add(h))
      c.state.unanswered.forEach((h) => unanswered.add(h))
      await c.context.close()
    }
  }))

  const entries = []
  for (const s of screens) {
    const r = results.get(s.id)
    const shots = {}
    const warnings = []
    let redirected = null
    for (const w of WIDTHS) {
      const x = r[w.key]
      if (x.file) shots[w.key] = x.file
      if (x.failed) warnings.push(`${w.key}: ${x.failed}`)
      for (const m of x.warnings || []) warnings.push(`${w.key}: ${m}`)
      redirected ??= x.redirected
    }
    if (!Object.keys(shots).length) {
      if (!WIDTHS.every((w) => r[w.key].none === "optional")) gaps.push({ route: s.route, reason: WIDTHS.map((w) => r[w.key].failed || r[w.key].none).find(Boolean) || "Not captured" })
      continue
    }
    if (redirected) {
      // The app sent us somewhere else, so this picture is not the page that was asked for.
      for (const f of Object.values(shots)) fs.rmSync(path.join(out, f), { force: true })
      gaps.push({ route: s.route, reason: `Redirected to ${redirected}` })
      continue
    }
    entries.push({ id: s.id, title: s.title, group: s.group, route: s.route, shots, ...(warnings.length ? { warnings } : {}) })
  }
  return { label: app.label, capturedAt: new Date().toISOString(), screens: entries, gaps, blocked: [...blocked].sort(), unanswered: [...unanswered].sort() }
}

// ---------- main ----------

const started = Date.now()
fs.mkdirSync(out, { recursive: true })
const manifestFile = path.join(out, "manifest.json")
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, "utf8")) : { apps: {} }
const rules = `MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, ${PUBLIC_HOSTS.map((h) => `EXCLUDE ${h}`).join(", ")}`
let browser
let failed = false
try {
  browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: [`--host-resolver-rules=${rules}`] })
  for (const app of selected) {
    const t = Date.now()
    try {
      const origin = app.key === "customer" ? await customerApp() : app.key === "office" ? await nextApp("office", "NEXT_PUBLIC_OFFICE_MOCK") : await nextApp("seller", "NEXT_PUBLIC_SELLER_MOCK")
      const result = await captureApp(browser, app, origin)
      if (only && manifest.apps[app.key]) {
        const old = manifest.apps[app.key]
        const fresh = new Map(result.screens.map((s) => [s.id, s]))
        result.screens = [...old.screens.map((s) => fresh.get(s.id) || s), ...result.screens.filter((s) => !old.screens.some((o) => o.id === s.id))]
        result.gaps = [...old.gaps.filter((g) => !result.gaps.some((n) => n.route === g.route)), ...result.gaps]
      }
      manifest.apps[app.key] = result
      fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1))
      const flagged = result.screens.filter((s) => s.warnings)
      console.log(`${app.label}: ${result.screens.length} screens, ${result.gaps.length} not captured, ${flagged.length} with warnings, ${Math.round((Date.now() - t) / 1000)}s`)
      for (const s of flagged) console.log(`  warning ${s.id}: ${s.warnings.join("; ")}`)
      for (const g of result.gaps) console.log(`  not captured ${g.route}: ${g.reason}`)
      if (result.unanswered.length) console.log(`  no fixture for: ${result.unanswered.join(", ")}`)
      if (result.blocked.length) console.log(`  refused requests to: ${result.blocked.join(", ")}`)
    } catch (e) {
      failed = true
      console.error(`${app.label}: ${e.message}`)
    }
  }
} finally {
  await browser?.close()
  cleanup()
}
console.log(`Done in ${Math.round((Date.now() - started) / 1000)}s. Pictures are in design-system/screens/.`)
process.exit(failed ? 1 : 0)
