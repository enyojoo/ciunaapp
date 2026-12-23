// Builds what viewer.html reads (tokens.css and cards.json, both gitignored) and fails on a card without a README or @dsCard header.
//   node design-system/scripts/build-cards.mjs          write (serve.mjs runs this on every page load)
//   node design-system/scripts/build-cards.mjs --check  verify only
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const check = process.argv.includes("--check")
const tokens = JSON.parse(fs.readFileSync(path.join(root, "tokens.json"), "utf8"))
const dir = path.join(root, "components")
const cards = []
let bad = 0
for (const name of fs.readdirSync(dir).sort()) {
  if (!fs.statSync(path.join(dir, name)).isDirectory()) continue
  const preview = path.join(dir, name, "preview.html")
  const readme = fs.existsSync(path.join(dir, name, "README.md"))
  if (!readme) { console.error(`${name}: missing README.md`); bad++ }
  if (!fs.existsSync(preview)) continue
  const head = fs.readFileSync(preview, "utf8").split("\n", 1)[0]
  if (!head.includes("@dsCard")) { console.error(`${name}: first line of preview.html must be the @dsCard header`); bad++; continue }
  const attr = (k) => (head.match(new RegExp(`${k}="([^"]*)"`)) || head.match(new RegExp(`${k}=(\\d+)`)) || [])[1]
  cards.push({ name, group: attr("group") || "Other", subtitle: attr("subtitle") || "", height: Number(attr("height")) || 200, width: Number(attr("width")) || 0, readme })
}
if (bad) process.exit(1)
// Every card records whether it is built (shown on the viewer's Changelog page). A missing entry is a warning.
const statusFile = path.join(root, "build-status.json")
const known = new Set(fs.existsSync(statusFile) ? JSON.parse(fs.readFileSync(statusFile, "utf8")).cards.map((c) => c.card) : [])
const unrecorded = cards.filter((c) => c.name !== "Cover" && !known.has(c.name)).map((c) => c.name)
if (unrecorded.length) console.warn(`no entry in build-status.json: ${unrecorded.join(", ")}`)
if (!check) {
  const vars = [...tokens.color.tokens, ...["spacing", "radius", "shadow", "size", "duration", "easing", "zIndex"].flatMap((f) => tokens[f].tokens)].map((t) => `--${t.name}:${t.value};`)
  vars.push(`--font-sans:${tokens.type.families.sans};`, `--font-mono:${tokens.type.families.mono};`)
  fs.writeFileSync(path.join(root, "tokens.css"), `:root{\n${vars.join("\n")}\n}\n`)
  const guides = fs.readdirSync(path.join(root, "guides")).filter((f) => f.endsWith(".md")).sort()
  fs.writeFileSync(path.join(root, "cards.json"), JSON.stringify({ cards, guides, tokens }) + "\n")
}
console.log(`cards: ${cards.length}`)
