// What changed, read from git: one entry per commit (newest first) with the areas touched and any new or removed cards and screens,
// plus an entry for work not committed yet. Nothing here is written by hand.
import { execFileSync } from "node:child_process"

const AREAS = [["design-system/", "Design system"], ["mobile/", "Customer app"], ["seller/", "Seller"], ["office/", "Office"], ["api/", "API"], ["supabase/", "Database"], ["packages/", "Shared"]]

/** A file that is a card or a screen, as the words the page shows; otherwise null. */
function itemOf(file) {
  let m = file.match(/^design-system\/components\/([^/]+)\/preview\.html$/)
  if (m) return { kind: "card", name: m[1] }
  m = file.match(/^mobile\/app\/(.+)\.tsx$/)
  if (m && !/(^|\/)[_+]/.test(m[1])) return { kind: "screen", name: "Customer app /" + m[1].replace(/\([^)]*\)\//g, "").replace(/(^|\/)index$/, "") }
  m = file.match(/^(seller|office)\/app\/(?:(.*)\/)?page\.tsx$/)
  if (m) return { kind: "screen", name: (m[1] === "seller" ? "Seller /" : "Office /") + (m[2] || "").replace(/\([^)]*\)\/?/g, "") }
  return null
}

function entry(date, title, files) {
  const e = { date, title, areas: [], added: [], removed: [] }
  for (const { status, file } of files) {
    const area = AREAS.find(([p]) => file.startsWith(p))
    if (area && !e.areas.includes(area[1])) e.areas.push(area[1])
    const item = (status === "A" || status === "D") && itemOf(file)
    if (item) e[status === "A" ? "added" : "removed"].push(item)
  }
  return e
}

export function history(repo, limit = 400) {
  const git = (...args) => execFileSync("git", ["-C", repo, "-c", "core.quotepath=false", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  const parse = (lines) => lines.filter(Boolean).map((l) => { const [s, ...rest] = l.split("\t"); return { status: s[0], file: rest[rest.length - 1] } })
  try {
    const log = git("log", `-n${limit}`, "-M", "--name-status", "--date=short", "--format=%x01%ad%x02%s")
    const entries = log.split("\x01").filter(Boolean).map((block) => {
      const [head, ...lines] = block.split("\n")
      const [date, title] = head.split("\x02")
      return entry(date, title, parse(lines))
    }).filter((e) => e.areas.length)
    const pending = git("status", "--porcelain", "--untracked-files=all").split("\n").filter(Boolean)
      .map((l) => ({ status: l.startsWith("??") || l[0] === "A" ? "A" : l.slice(0, 2).includes("D") ? "D" : "M", file: l.slice(3).split(" -> ").pop() }))
    const open = entry("", "Not committed yet", pending)
    return open.areas.length ? [open, ...entries] : entries
  } catch {
    return [] // not a git checkout
  }
}

/** Cards whose code file or spec changed after the commit their build status was checked at. */
export function changedSince(repo, commit, cards) {
  try {
    const out = (...args) => execFileSync("git", ["-C", repo, "-c", "core.quotepath=false", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).split("\n")
    const changed = new Set([...out("diff", "--name-only", commit), ...out("ls-files", "--others", "--exclude-standard")])
    return cards.filter((c) => (c.code && changed.has(c.code.split(":")[0])) || changed.has(`design-system/components/${c.card}/preview.html`) || changed.has(`design-system/components/${c.card}/README.md`)).map((c) => c.card)
  } catch {
    return []
  }
}
