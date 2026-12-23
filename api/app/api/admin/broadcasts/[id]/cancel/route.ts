import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert } from "@/lib/merchant/errors"
import { isUuid } from "@/lib/merchant/office"
import { audit } from "@/lib/merchant/audit"
import { checkAction } from "@/lib/marketplace/office-actions"

export const dynamic = "force-dynamic"

/** Stop an announcement. Customers already notified keep it. -> { ok } */
export const POST = adminRoute("notifications.broadcast", async (_req, admin, params) => {
  assert(isUuid(params.id), "BROADCAST_NOT_FOUND", 404)
  const { data, error } = await createServerClient()
    .from("broadcasts")
    .update({ status: "cancelled", finished_at: new Date().toISOString() })
    .eq("id", params.id)
    .in("status", ["queued", "sending"])
    .select("id,processed")
    .maybeSingle()
  checkAction(error)
  assert(data, "BROADCAST_NOT_OPEN", 409)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "broadcast.cancelled", entityType: "broadcast", entityId: params.id, details: { processed: (data as { processed: number }).processed } })
  return { ok: true }
})
