import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { rateLimit } from "@/lib/rate-limit"
import { checkAction } from "@/lib/marketplace/office-actions"
import { isMissingSchemaError } from "@/lib/safe-select"
import { BROADCASTS_PER_DAY, parseBroadcast } from "@/lib/broadcasts"

export const dynamic = "force-dynamic"

const SELECT = "id,title,body,language,status,recipients,processed,delivered,created_by,created_at,finished_at"

/** Past and pending announcements, newest first. -> { available, dailyLimit, broadcasts } */
export const GET = adminRoute("notifications.broadcast", async () => {
  const { data, error } = await createServerClient().from("broadcasts").select(SELECT).order("created_at", { ascending: false }).limit(50)
  if (isMissingSchemaError(error)) return { available: false, dailyLimit: BROADCASTS_PER_DAY, broadcasts: [] }
  check(error)
  return { available: true, dailyLimit: BROADCASTS_PER_DAY, broadcasts: data || [] }
})

/**
 * Queue an announcement: { title: { en, ru?, ... }, body: { en, ... }, audience?: { language? }, idempotencyKey } -> { id }.
 * Sent in batches by the per-minute job, only to customers who have announcements on.
 */
export const POST = adminRoute("notifications.broadcast", async (req, admin) => {
  const b = parseBroadcast(await readJson(req))
  assert(await rateLimit(`broadcast:${admin.id}`, 5, 600), "RATE_LIMITED", 429)
  const { data, error } = await createServerClient().rpc("broadcast_create", { p_title: b.title, p_body: b.body, p_language: b.language, p_actor: admin.id, p_key: b.key, p_daily: BROADCASTS_PER_DAY })
  checkAction(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "broadcast.created", entityType: "broadcast", entityId: data as string, details: { title: b.title, body: b.body, language: b.language } })
  return { id: data as string }
})
