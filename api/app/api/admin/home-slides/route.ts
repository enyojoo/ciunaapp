import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"

export const dynamic = "force-dynamic"

const KEY = "home_slides"
const LANGS = ["en", "ru", "fr", "es", "zh", "pt"]

async function stored(db: any): Promise<unknown[]> {
  const { data, error } = await db.from("system_settings").select("value").eq("key", KEY).maybeSingle()
  check(error)
  try {
    const parsed = JSON.parse(String((data as { value?: string } | null)?.value || "[]"))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const texts = (v: unknown, max: number) =>
  Object.fromEntries(Object.entries((v && typeof v === "object" ? v : {}) as Record<string, unknown>)
    .filter(([lang, s]) => LANGS.includes(lang) && typeof s === "string" && s.trim())
    .map(([lang, s]) => [lang, String(s).trim().slice(0, max)]))

/** settings.manage. GET -> { slides } (inactive ones too) */
export const GET = adminRoute("settings.manage", async () => ({ slides: await stored(createServerClient()) }))

/** PUT { slides: [{ id, title: {en,...}, body: {en,...}, href?, ad?, active? }] } (up to 6, replaces the list) -> { slides } */
export const PUT = adminRoute("settings.manage", async (req, admin) => {
  const b = await readJson(req)
  assert(Array.isArray(b.slides) && b.slides.length <= 6, "SLIDES_INVALID", 422)
  const slides = (b.slides as Record<string, any>[]).map((s) => {
    const id = String(s?.id || "").slice(0, 60)
    const title = texts(s?.title, 120)
    const body = texts(s?.body, 300)
    const href = String(s?.href || "").trim().slice(0, 300)
    const active = s?.active !== false
    assert(id, "SLIDES_INVALID", 422)
    assert(!active || (title.en && body.en), "SLIDE_TEXT_REQUIRED", 422)
    assert(!href || (href.startsWith("/") && !href.startsWith("//")), "SLIDE_LINK_INVALID", 422)
    return { id, title, body, ...(href ? { href } : {}), ...(s?.ad ? { ad: true } : {}), active }
  })
  const db = createServerClient()
  const before = await stored(db)
  check((await db.from("system_settings").upsert({ key: KEY, value: JSON.stringify(slides), data_type: "json", category: "platform", is_active: true, updated_at: new Date().toISOString() }, { onConflict: "key" })).error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "home_slides.updated", entityType: "system_settings", entityId: KEY, details: { before, after: slides } })
  return { slides }
})
