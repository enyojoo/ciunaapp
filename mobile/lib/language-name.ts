import data from "./names-data.json"

type Names = Record<string, Record<string, string>>

/** The phone app's engine has no Intl.DisplayNames, so names come from `names-data.json` first (scripts/build-names.mjs). */
function named(type: "region" | "language", code: string, locale: string): string {
  const known = (data[type] as Names)[(locale || "en").slice(0, 2)] ?? (data[type] as Names).en
  if (known[code]) return known[code]
  try {
    return new Intl.DisplayNames([locale || "en"], { type }).of(code) || code
  } catch {
    return code
  }
}

/** A language's name in the viewer's own language ("ru" -> "Russian" / "Русский"), falling back to the code. */
export function languageName(code: string, locale: string): string {
  const name = named("language", code.toLowerCase(), locale)
  return name === code.toLowerCase() ? code : name.charAt(0).toUpperCase() + name.slice(1)
}

/** A country's name in the viewer's own language ("NG" -> "Nigeria" / "Нигерия"), falling back to the code. */
export function countryNameOf(code: string, locale: string): string {
  return named("region", code.toUpperCase(), locale)
}
