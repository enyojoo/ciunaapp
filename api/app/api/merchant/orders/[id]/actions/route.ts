import { merchantRoute, readJson } from "@/lib/merchant/http"
import { assert, MerchantError } from "@/lib/merchant/errors"
import { toSellerOrder, sellerActions, loadOwnedOrder, attachLogistics, attachEarnings } from "@/lib/merchant/orders"
import { transition, callOrderFunction, MarketplaceError } from "@/lib/marketplace/service"
import { cleanArrangement } from "@/lib/merchant/delivery-arrangement"
import { createServerClient } from "@/lib/supabase"
import { audit } from "@/lib/merchant/audit"
import { recordEarningForOrder, snapshotOrderFee } from "@/lib/merchant/money"

/**
 * accept | start | fulfill | reject drive the same state machine Office uses (marketplace_transition).
 * Pickup orders also take ready (packed, waiting) and handover (the buyer's 4-digit code, or a reason); delivery requests take
 * arrange_delivery (carrier, cost, time, tracking link), which can be sent again to update it.
 */
export const POST = merchantRoute(
  "orders",
  async (req, { user, merchant }, params) => {
    const body = await readJson(req)
    const action = String(body.action)
    assert(["accept", "start", "fulfill", "reject", "ready", "handover", "arrange_delivery", "out_for_delivery"].includes(action), "INVALID_ACTION")
    const order = await loadOwnedOrder(merchant.id, params.id)
    assert(sellerActions(order).includes(action), action === "reject" ? "REJECT_NOT_ALLOWED" : "INVALID_TRANSITION", 409, { state: order.fulfillment_state })

    // An order accepted before accept started it moves to preparing with its first real step, so the customer never sees it skip "Preparing".
    if (["ready", "out_for_delivery", "arrange_delivery"].includes(action) && order.fulfillment_state === "accepted") {
      try { await transition(order.id, "start", user.id, {}) } catch (e) { if (e instanceof MarketplaceError) throw new MerchantError(e.code, e.status); throw e }
    }
    const data: Record<string, unknown> = {}
    let dbAction = action
    let custom: (() => Promise<void>) | null = null
    if (action === "ready") custom = () => callOrderFunction("marketplace_pickup_ready", { p_order: order.id, p_actor: user.id })
    if (action === "out_for_delivery") {
      custom = async () => {
        const seen = await createServerClient().from("marketplace_events").select("id", { count: "exact", head: true }).eq("order_id", order.id).eq("kind", "out_for_delivery")
        if ((seen.count ?? 0) > 0) return
        await callOrderFunction("marketplace_event", { p_order: order.id, p_kind: "out_for_delivery", p_actor: user.id, p_message: "Out for delivery.", p_visible: true, p_details: {} })
      }
    }
    if (action === "handover") {
      const code = String(body.code ?? "").trim()
      assert(code === "" || /^[0-9]{4}$/.test(code), "PICKUP_CODE_INVALID", 422)
      const reason = String(body.reason ?? "").trim().slice(0, 300)
      custom = () => callOrderFunction("marketplace_handover", { p_order: order.id, p_actor: user.id, p_code: code || null, p_reason: reason || null })
    }
    if (action === "arrange_delivery") {
      const a = cleanArrangement(body)
      custom = () => callOrderFunction("marketplace_arrange_delivery", { p_order: order.id, p_actor: user.id, p_data: a })
    }
    if (action === "reject") {
      const reason = String(body.reason || "").trim().slice(0, 500)
      assert(reason.length >= 3, "REASON_REQUIRED", 422)
      dbAction = "cancel"
      data.reason = `Rejected by seller: ${reason}`
    }
    if (action === "fulfill") {
      data.note = String(body.note || "").trim().slice(0, 1000)
      if ((order.fulfillment_mode === "delivery_request" || order.fulfillment_mode === "delivery") && !data.note) data.note = "Delivered."
      if (order.fulfillment_mode === "digital") data.digitalContent = String(body.digitalContent || "").trim().slice(0, 8000)
    }
    try {
      if (custom) await custom()
      else await transition(order.id, dbAction, user.id, data)
      // Accepting an order that has a preparing step starts it too: one tap for the seller, and the customer sees "Preparing".
      if (action === "accept" && ["pickup", "delivery", "delivery_request"].includes(order.fulfillment_mode)) await transition(order.id, "start", user.id, {})
    } catch (e) {
      if (e instanceof MarketplaceError) throw new MerchantError(e.code, e.status)
      throw e
    }
    if (action === "accept") await snapshotOrderFee(order.id)
    if (action === "fulfill" || action === "handover") await recordEarningForOrder(order.id)
    await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: `order.${action}`, entityType: "marketplace_order", entityId: order.id, details: action === "reject" ? { reason: data.reason } : action === "arrange_delivery" ? { carrier: String(body.carrier || "").slice(0, 80) } : {} })
    const { data: fresh } = await createServerClient().from("marketplace_orders").select("*").eq("id", order.id).single()
    const sellerOrder = toSellerOrder(fresh)
    await attachLogistics([sellerOrder])
    await attachEarnings([fresh], [sellerOrder])
    return { order: sellerOrder }
  },
  { allowStatuses: ["live", "paused"] },
)
