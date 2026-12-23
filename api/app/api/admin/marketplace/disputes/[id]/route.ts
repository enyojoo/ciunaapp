import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isUuid } from "@/lib/merchant/office"
import { checkAction } from "@/lib/marketplace/office-actions"

/**
 * Work a dispute (orders.manage). Body { action: "review" | "resolve" | "reject", resolution? }; resolution (>= 5 chars)
 * is required to resolve or reject and is shown to the customer. Money is separate: POST /api/admin/marketplace/orders/[id]/refund.
 * -> { dispute }
 */
export const POST = adminRoute("orders.manage", async (req, admin, params) => {
  assert(isUuid(params.id), "DISPUTE_NOT_FOUND", 404)
  const body = await readJson(req)
  const action = body.action as "review" | "resolve" | "reject"
  assert(["review", "resolve", "reject"].includes(action), "INVALID_ACTION")
  const resolution = String(body.resolution || "").trim()
  if (action !== "review") assert(resolution.length >= 5 && resolution.length <= 2000, "RESOLUTION_REQUIRED", 422)
  const db = createServerClient()
  const now = new Date().toISOString()
  const status = action === "review" ? "under_review" : action === "resolve" ? "resolved" : "rejected"
  const patch = action === "review" ? { status, updated_at: now } : { status, resolution, resolved_by: admin.id, resolved_at: now, updated_at: now }
  const { data, error } = await db.from("order_disputes").update(patch).eq("id", params.id).in("status", action === "review" ? ["open"] : ["open", "under_review"]).select("*").maybeSingle()
  checkAction(error)
  assert(data, "DISPUTE_NOT_OPEN", 409)
  const dispute = data as any
  if (action !== "review") {
    const event = await db.rpc("marketplace_event", { p_order: dispute.order_id, p_kind: `dispute_${status}`, p_actor: admin.id, p_message: resolution, p_visible: true, p_details: { disputeId: dispute.id } })
    if (event.error) console.error("dispute event failed", event.error.message)
  }
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: `order.dispute_${status}`, entityType: "order_dispute", entityId: dispute.id, details: { orderId: dispute.order_id, resolution: resolution || null } })
  return { dispute }
})
