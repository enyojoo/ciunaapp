import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isUuid } from "@/lib/merchant/office"
import { checkAction, marketplaceCall, officeOrder, tellSeller } from "@/lib/marketplace/office-actions"
import { getOrder, transition } from "@/lib/marketplace/service"
import { recordEarningForOrder } from "@/lib/merchant/money"

export const dynamic = "force-dynamic"

async function bookingSlot(db: any, orderId: string) {
  const r = await db.from("marketplace_reservations").select("slot_id").eq("order_id", orderId).eq("state", "consumed").not("slot_id", "is", null).maybeSingle()
  check(r.error)
  if (!r.data) return null
  const s = await db.from("expert_service_slots").select("id,expert_service_id,slot_start,slot_end,status").eq("id", r.data.slot_id).maybeSingle()
  check(s.error)
  return s.data as { id: string; expert_service_id: string; slot_start: string; slot_end: string } | null
}

/** A marketplace booking and the open times it can move to (orders.manage). GET -> { current, openSlots: [{ id, slot_start, slot_end }] } */
export const GET = adminRoute("orders.manage", async (_req, _admin, params) => {
  const db = createServerClient()
  const order = await officeOrder(params.id, db)
  assert(order.line === "experts", "NOT_A_BOOKING", 409)
  const current = await bookingSlot(db, order.id)
  if (!current) return { current: null, openSlots: [] }
  const open = await db.from("expert_service_slots").select("id,slot_start,slot_end").eq("expert_service_id", current.expert_service_id).eq("status", "available").gt("slot_start", new Date().toISOString()).order("slot_start").limit(100)
  check(open.error)
  return { current, openSlots: open.data || [] }
})

/**
 * Change a marketplace booking (orders.manage).
 * Body { status: "in_progress" | "completed" } or { slotId, reason } to reschedule. -> { order }
 * Cancelling after acceptance is POST ./refund with cancel: true (finance).
 */
export const PATCH = adminRoute("orders.manage", async (req, admin, params) => {
  const body = await readJson(req)
  const db = createServerClient()
  const order = await officeOrder(params.id, db)
  assert(order.line === "experts", "NOT_A_BOOKING", 409)
  const base = { actorKind: "admin" as const, actorId: admin.id, actorRole: admin.role, merchantId: order.merchant_id, entityType: "marketplace_order", entityId: order.id }
  if (body.slotId !== undefined) {
    const reason = String(body.reason || "").trim()
    assert(isUuid(String(body.slotId)), "SLOT_UNAVAILABLE", 409)
    assert(reason.length >= 5 && reason.length <= 1000, "REASON_REQUIRED", 422)
    const { error } = await db.rpc("marketplace_office_reschedule", { p_order: order.id, p_actor: admin.id, p_slot: body.slotId, p_reason: reason })
    checkAction(error)
    await audit({ ...base, action: "booking.rescheduled", details: { slotId: body.slotId, reason } })
    await tellSeller(order, "rescheduled", String(body.slotId))
  } else {
    const action = body.status === "in_progress" ? "start" : body.status === "completed" ? "fulfill" : null
    assert(action, "INVALID_ACTION")
    await marketplaceCall(transition(order.id, action, admin.id, {}))
    await audit({ ...base, action: `order.${action}`, details: { publicId: order.public_id } })
    if (action === "fulfill") await recordEarningForOrder(order.id)
  }
  return { order: await marketplaceCall(getOrder(order.id, undefined, true)) }
})
