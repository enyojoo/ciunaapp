import { DEFAULT_REGION, HUB_ASSETS_BUCKET, LIVE_REGIONS } from "@ciuna/shared"

const LANGUAGES = ["ru", "fr", "es", "pt", "zh"]

/** Words per language: known languages, trimmed, empty ones dropped so the app's own wording is used. */
export function cleanTranslations(input: unknown): Record<string, { title?: string; short_description?: string }> {
  const out: Record<string, { title?: string; short_description?: string }> = {}
  if (!input || typeof input !== "object") return out
  for (const lang of LANGUAGES) {
    const row = (input as any)[lang]
    const title = String(row?.title ?? "").trim().slice(0, 60)
    const sub = String(row?.short_description ?? "").trim().slice(0, 160)
    if (title || sub) out[lang] = { ...(title ? { title } : {}), ...(sub ? { short_description: sub } : {}) }
  }
  return out
}

export function cleanRegionStates(input: unknown): Record<string, "live" | "soon"> {
  const out: Record<string, "live" | "soon"> = {}
  for (const r of LIVE_REGIONS as readonly string[]) {
    const v = (input as any)?.[r]
    if (r !== DEFAULT_REGION.code && (v === "live" || v === "soon")) out[r] = v
  }
  return out
}

/** Path in the bucket of an icon uploaded for a service line in Office; null for any other address, which is never touched. */
export function uploadedIconPath(url: string): string | null {
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/storage/v1/object/public/${HUB_ASSETS_BUCKET}/`
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !url.startsWith(base)) return null
  const path = url.slice(base.length)
  return /^hub-service-lines\/line_\d+\.[a-z]+$/.test(path) ? path : null
}
