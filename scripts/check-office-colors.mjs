// Office and Seller must colour with the design tokens (success, warning, destructive, neutral, refer, primary-*), never with
// raw Tailwind palette classes (bg-green-100, text-gray-600) or hex literals in markup.
import fs from "node:fs"
import path from "node:path"

const roots = ["office/app", "office/components", "office/lib", "seller/app", "seller/components"]
const PALETTE = /\b(?:bg|text|border|ring|divide|from|to|via|fill|stroke)-(?:gray|slate|zinc|neutral|stone|green|emerald|red|rose|yellow|amber|orange|purple|violet|blue|sky|indigo|pink|teal|cyan|lime)-(?:50|100|200|300|400|500|600|700|800|900|950)\b/
const HEX = /#[0-9a-fA-F]{6}\b/
const bad = []
const walk = (d) => {
  if (!fs.existsSync(d)) return
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== ".next") walk(p) }
    else if (/\.(tsx|ts)$/.test(e.name)) {
      fs.readFileSync(p, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return
        const m = line.match(PALETTE) || (/className|class=/.test(line) ? line.match(HEX) : null)
        if (m) bad.push(`${p}:${i + 1}  ${m[0]}`)
      })
    }
  }
}
for (const r of roots) walk(r)
if (bad.length) {
  console.error("Raw colours in Office or Seller (use the design tokens, see design-system/tokens.json):\n" + bad.slice(0, 40).join("\n") + (bad.length > 40 ? `\n... and ${bad.length - 40} more` : ""))
  process.exit(1)
}
console.log("Office and Seller use design tokens only")
