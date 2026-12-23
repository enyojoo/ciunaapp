import { createServerClient } from "@/lib/supabase"
import { assert, check } from "./errors"
import { commissionForOrder, loadFeeRules, loadPlan } from "./money"

/** Seller-facing view of marketplace orders. Never exposes payment attempts, provider data or internal notes. */
export type SellerOrderStatus = "new" | "accepted" | "preparing" | "completed" | "cancelled"

export function sellerStatus(o: { fulfillment_state: string; payment_state: string }): SellerOrderStatus {
  switch (o.fulfillment_state) {
    case "awaiting_acceptance":
      return "new"
    case "accepted":
      return "accepted"
    case "in_progress":
      return "preparing"
    case "fulfilled":
      return "completed"
    default:
      return "cancelled"
  }
}

/** Which seller actions are valid right now. Mirrors marketplace_transition in the database. */
export function sellerActions(o: { fulfillment_state: string; payment_state: string; exception_reason: string | null; fulfillment_mode: string; line: string }): string[] {
  if (o.payment_state !== "paid" && o.payment_state !== "refund_pending") return []
  if (o.exception_reason) return []
  const pickup = o.fulfillment_mode === "pickup"
  const request = o.fulfillment_mode === "delivery_request"
  switch (o.fulfillment_state) {
    case "awaiting_acceptance":
      return ["accept", "reject"]
    case "accepted":
      // Pickup is completed by handing the order over (with the buyer's code); a delivery request by arranging a carrier, then marking it delivered.
      if (pickup) return ["start", "ready", "handover"]
      if (request) return ["start", "arrange_delivery", "fulfill"]
      if (o.fulfillment_mode === "delivery") return ["start", "out_for_delivery", "fulfill"]
      // Digital goods and bookings have no preparing step.
      return ["fulfill"]
    case "in_progress":
      if (pickup) return ["ready", "handover"]
      if (request) return ["arrange_delivery", "fulfill"]
      if (o.fulfillment_mode === "delivery") return ["out_for_delivery", "fulfill"]
      return ["fulfill"]
    default:
      return []
  }
}

export function toSellerOrder(o: any) {
  const snap = o.snapshot || {}
  const status = sellerStatus(o)
  return {
    // The pickup code is not here on purpose: the buyer tells it to the seller at handover. `codeRequired` says whether to ask for it.
    pickup:
      o.fulfillment_mode === "pickup"
        ? {
            pointName: snap.pickupPointName ?? null,
            address: snap.pickupLocation ?? null,
            slot: o.pickup_slot_start ? { start: o.pickup_slot_start, end: o.pickup_slot_end ?? null, timezone: snap.pickupTimeZone ?? null } : null,
            codeRequired: !!o.pickup_point_id,
            readyAt: null as string | null,
          }
        : null,
    // Own delivery: when the seller marked the order out for delivery.
    outForDeliveryAt: null as string | null,
    deliveryRequest:
      o.fulfillment_mode === "delivery_request"
        ? { window: snap.deliveryWindow ?? "any", note: snap.deliveryNote ?? null, arrangement: null as Record<string, unknown> | null }
        : null,
    id: o.id,
    publicId: o.public_id,
    line: o.line,
    status,
    paymentState: o.payment_state,
    fulfillmentMode: o.fulfillment_mode,
    createdAt: o.created_at,
    dueAt: o.attention_due_at,
    overdue: Boolean(o.attention_due_at && new Date(o.attention_due_at).getTime() < Date.now() && (status === "new" || status === "accepted" || status === "preparing")),
    title: snap.title,
    items: (snap.lines || []).map((l: any) => ({ id: l.id, title: l.title, quantity: l.quantity, unitPrice: l.unitPrice, ...(l.options ? { options: l.options } : {}) })),
    totals: snap.totals
      ? {
          currency: snap.totals.productCurrency,
          subtotal: snap.totals.subtotal,
          deliveryFee: snap.totals.deliveryFee,
        }
      : null,
    customer: { name: snap.contactName ?? null, phone: snap.contactPhone ?? null, email: snap.contactEmail ?? null },
    delivery: { address: snap.deliveryAddressLine ?? null, pickupLocation: snap.pickupLocation ?? null, pickupHours: snap.pickupHours ?? null },
    note: snap.note ?? null,
    slot: snap.slotStart ? { start: snap.slotStart, end: snap.slotEnd, timezone: snap.timezone } : null,
    digitalContent: o.digital_content ?? null,
    actions: sellerActions(o),
    exception: o.exception_reason ?? null,
  }
}

/**
 * Adds what lives outside the order row: when a pickup order was marked ready, and what the seller arranged for a delivery request.
 * One query each for the whole page. A failed lookup only leaves those fields empty.
 */
export async function attachLogistics(orders: any[]): Promise<void> {
  const pickups = orders.filter((o) => o.pickup)
  const deliveries = orders.filter((o) => o.fulfillmentMode === "delivery")
  const requests = orders.filter((o) => o.deliveryRequest)
  const db = createServerClient()
  if (pickups.length) {
    const r = await db.from("marketplace_events").select("order_id,created_at").eq("kind", "ready").in("order_id", pickups.map((o) => o.id))
    if (!r.error) for (const e of (r.data as { order_id: string; created_at: string }[]) || []) {
      const o = pickups.find((x) => x.id === e.order_id)
      if (o && (!o.pickup.readyAt || e.created_at < o.pickup.readyAt)) o.pickup.readyAt = e.created_at
    }
  }
  if (deliveries.length) {
    const r = await db.from("marketplace_events").select("order_id,created_at").eq("kind", "out_for_delivery").in("order_id", deliveries.map((o) => o.id))
    if (!r.error) for (const e of (r.data as { order_id: string; created_at: string }[]) || []) {
      const o = deliveries.find((x) => x.id === e.order_id)
      if (o && (!o.outForDeliveryAt || e.created_at < o.outForDeliveryAt)) o.outForDeliveryAt = e.created_at
    }
  }
  if (requests.length) {
    const r = await db.from("marketplace_order_delivery").select("order_id,carrier,fee_amount,fee_currency,eta_text,tracking_url,tracking_ref,note,arranged_at,updated_at").in("order_id", requests.map((o) => o.id))
    if (!r.error) for (const d of (r.data as any[]) || []) {
      const o = requests.find((x) => x.id === d.order_id)
      if (o) o.deliveryRequest.arrangement = { carrier: d.carrier, feeAmount: d.fee_amount != null ? Number(d.fee_amount) : null, feeCurrency: d.fee_currency, etaText: d.eta_text, trackingUrl: d.tracking_url, trackingRef: d.tracking_ref, note: d.note, arrangedAt: d.arranged_at, updatedAt: d.updated_at }
    }
  }
}

/** Load an order only if it belongs to this merchant (id or public id). */
export async function loadOwnedOrder(merchantId: string, id: string) {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  let q = createServerClient().from("marketplace_orders").select("*").eq("merchant_id", merchantId)
  q = uuid.test(id) ? q.eq("id", id) : q.eq("public_id", id.toUpperCase())
  const { data, error } = await q.maybeSingle()
  check(error)
  assert(data, "ORDER_NOT_FOUND", 404)
  return data
}


export interface SellerEarnings { currency: string | null; gross: number; fee: number; net: number; percent: number | null; /** true until the order is accepted: the fee is frozen at acceptance. */ estimated: boolean }

/**
 * Adds gross, Ciuna fee and what the seller earns. Accepted orders use the frozen order_fees row; new orders get an estimate
 * from the rules in force now. Delivery fees are never commissioned. A failure leaves `earnings` null so a list never breaks.
 */
export async function attachEarnings(rows: any[], mapped: any[]): Promise<void> {
  for (const m of mapped) m.earnings = null
  if (!rows.length) return
  try {
    const db = createServerClient()
    const frozen = await db.from("order_fees").select("order_id,currency,subtotal,commission,snapshot").in("order_id", rows.map((r) => r.id))
    const byOrder = new Map<string, any>(((frozen.error ? [] : frozen.data) as any[]).map((f) => [f.order_id, f]))
    const missing = rows.filter((r) => !byOrder.has(r.id) && r.merchant_id && sellerStatus(r) !== "cancelled")
    let rules: any[] = []
    const plans = new Map<string, any>()
    if (missing.length) {
      rules = await loadFeeRules("commission")
      for (const mid of new Set(missing.map((r) => r.merchant_id as string))) plans.set(mid, await loadPlan(mid))
    }
    const estimates = new Map<string, any>()
    await Promise.all(missing.map(async (r) => {
      try { estimates.set(r.id, await commissionForOrder(r, { rules, plan: plans.get(r.merchant_id) ?? null })) } catch { /* leave empty */ }
    }))
    rows.forEach((r, i) => {
      const f = byOrder.get(r.id)
      if (f) {
        const gross = Number(f.subtotal), fee = Number(f.commission)
        mapped[i].earnings = { currency: f.currency ?? null, gross, fee, net: Math.round((gross - fee) * 100) / 100, percent: f.snapshot?.percent != null ? Number(f.snapshot.percent) : null, estimated: false } satisfies SellerEarnings
      } else if (estimates.has(r.id)) {
        const c = estimates.get(r.id)
        mapped[i].earnings = { currency: c.currency ?? null, gross: c.subtotal, fee: c.fee, net: Math.round((c.subtotal - c.fee) * 100) / 100, percent: c.percent ?? null, estimated: true } satisfies SellerEarnings
      }
    })
  } catch (e) {
    console.error("ORDER_EARNINGS_FAILED", e instanceof Error ? e.message : e)
  }
}
