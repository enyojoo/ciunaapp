// Country and language names for the phone app: its JavaScript engine (Hermes) has no Intl.DisplayNames.
//   node mobile/scripts/build-names.mjs   (run after adding a currency, region or app language)
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const mobile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const flags = fs.readFileSync(path.join(mobile, "lib/currency-flag-country.ts"), "utf8")
const regions = [...new Set([...flags.matchAll(/^ {2}[A-Z]{3}: "([A-Z]{2})"/gm)].map((m) => m[1]))].sort()
const languages = "af am ar az be bg bn cs da de el en es et fa fi fr ha he hi hu hy id ig it ja ka kk ko ky lt lv mn ms ne nl no pl ps pt ro ru rw si sn so sr sw ta tg th ti tk tr tt uk ur uz vi wo xh yo zh zu".split(" ")
const table = (type, codes) =>
  Object.fromEntries(
    ["en", "ru", "fr", "es", "pt", "zh"].map((l) => {
      const names = new Intl.DisplayNames([l], { type })
      return [l, Object.fromEntries(codes.map((c) => [c, names.of(c)]))]
    }),
  )
fs.writeFileSync(
  path.join(mobile, "lib/names-data.json"),
  JSON.stringify({ region: table("region", regions), language: table("language", languages) }, null, 1) + "\n",
)
console.log(`names: ${regions.length} countries, ${languages.length} languages`)
