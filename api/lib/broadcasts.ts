/** Office announcements: validation and the per-minute sender. */
import { createServerClient } from "@/lib/supabase"
import { assert } from "@/lib/merchant/errors"
import { SUPPORTED_LANGUAGES } from "@/lib/merchant/status"
import { sendPushToUser } from "@/lib/push"

export const BROADCASTS_PER_DAY = 3
export const BATCH = 100

function localised(input: unknown, max: number, code: string) {
  assert(input && typeof input === "object" && !Array.isArray(input), code, 400)
  const out: Record<string, string> = {}
  for (const [lang, value] of Object.entries(input as Record<string, unknown>)) {
    const s = String(value ?? "").trim()
    if (!s) continue
    assert((SUPPORTED_LANGUAGES as readonly string[]).includes(lang) && s.length <= max, code, 400)
    out[lang] = s
  }
  assert(out.en, code, 400)
  return out
}

export function broadcastLanguage(audience: unknown): string | null {
  const language = (audience as { language?: unknown } | null | undefined)?.language
  if (language == null || language === "") return null
  assert((SUPPORTED_LANGUAGES as readonly string[]).includes(String(language)), "LANGUAGE_INVALID", 400)
  return String(language)
}

export function parseBroadcast(body: Record<string, any>) {
  const key = String(body.idempotencyKey ?? "")
  assert(key.length >= 8 && key.length <= 128, "INVALID_IDEMPOTENCY_KEY", 400)
  return { title: localised(body.title, 80, "TITLE_REQUIRED"), body: localised(body.body, 240, "BODY_REQUIRED"), language: broadcastLanguage(body.audience), key }
}

/** Sends the next batch, if an announcement is waiting. Does nothing before broadcasts.sql has run. */
export async function sendBroadcasts(db: any = createServerClient(), push: typeof sendPushToUser = sendPushToUser): Promise<{ claimed: number; sent: number }> {
  const { data, error } = await db.rpc("broadcast_next_batch", { p_limit: BATCH })
  if (error) {
    if (error.code === "42883" || error.code === "PGRST202") return { claimed: 0, sent: 0 }
    throw new Error(error.message)
  }
  const rows = (data || []) as { broadcast_id: string; user_id: string; title: string; body: string }[]
  let sent = 0
  for (let i = 0; i < rows.length; i += 10) {
    const counts = await Promise.all(
      rows.slice(i, i + 10).map((r) => push(r.user_id, { title: r.title, body: r.body, data: { type: "announcement", broadcastId: r.broadcast_id } }, "announcements")),
    )
    sent += counts.filter((n) => n > 0).length
  }
  if (rows.length && sent) await db.rpc("broadcast_delivered", { p_id: rows[0]!.broadcast_id, p_count: sent })
  return { claimed: rows.length, sent }
}
