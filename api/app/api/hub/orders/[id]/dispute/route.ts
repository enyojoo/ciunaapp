import { marketplaceRoute } from "@/lib/marketplace/http"
import { assert, db, getOrder, MarketplaceError } from "@/lib/marketplace/service"
import { isMissingFeature } from "@/lib/marketplace/office-actions"
import { audit } from "@/lib/merchant/audit"
import { disputeWindow, notifyOfficeOfDispute } from "@/lib/marketplace/disputes"
import { tellSeller } from "@/lib/marketplace/office-actions"

const REASONS = ["not_received", "not_as_described", "damaged", "wrong_item", "service_not_provided", "other"]
const SELECT = "id,reason,message,status,resolution,created_at,resolved_at"

async function load(orderId: string) {
  const { data, error } = await db().from("order_disputes").select(SELECT).eq("order_id", orderId).order("created_at", { ascending: false })
  if (error) {
    if (isMissingFeature(error)) return null
    throw new MarketplaceError("MARKETPLACE_UNAVAILABLE", 503)
  }
  return (data || []) as { status: string }[]
}

/** The caller's disputes on their order. -> { available, canDispute, deadline, dispute, disputes } */
export const GET = marketplaceRoute(async (_, ctx, user) => {
  const order = await getOrder(ctx.params.id, user.id)
  const rows = await load(order.id)
  if (!rows) return { available: false, canDispute: false, deadline: null, dispute: null, disputes: [] }
  const open = rows.some((d) => d.status === "open" || d.status === "under_review")
  const window = disputeWindow(order as never)
  return { available: true, canDispute: window.eligible && !open, deadline: window.deadline, dispute: rows[0] ?? null, disputes: rows }
})

/** Raise a dispute: any time while accepted or in progress, and until 14 days after completion. Body { reason, message } -> { dispute } */
export const POST = marketplaceRoute(async (request, ctx, user) => {
  const body = await request.json()
  const reason = String(body?.reason || "")
  const message = String(body?.message || "").trim()
  assert(REASONS.includes(reason), "DISPUTE_REASON_REQUIRED", 400)
  assert(message.length >= 5 && message.length <= 2000, "DISPUTE_MESSAGE_REQUIRED", 400)
  const order = await getOrder(ctx.params.id, user.id)
  const window = disputeWindow(order as never)
  assert(window.eligible, window.deadline ? "DISPUTE_WINDOW_CLOSED" : "DISPUTE_NOT_ALLOWED")
  const { data, error } = await db().from("order_disputes").insert({ order_id: order.id, user_id: user.id, reason, message }).select(SELECT).single()
  if (error) {
    if (isMissingFeature(error)) throw new MarketplaceError("FEATURE_NOT_ENABLED", 503)
    if (error.code === "23505") throw new MarketplaceError("DISPUTE_ALREADY_OPEN", 409)
    throw new MarketplaceError("MARKETPLACE_UNAVAILABLE", 503)
  }
  const event = await db().rpc("marketplace_event", { p_order: order.id, p_kind: "dispute_opened", p_actor: user.id, p_message: "Dispute opened.", p_visible: true, p_details: { disputeId: (data as any).id } })
  if (event.error) console.error("dispute event failed", event.error.message)
  await audit({ actorKind: "system", actorId: user.id, action: "order.dispute_opened", entityType: "order_dispute", entityId: (data as any).id, details: { orderId: order.id, reason } })
  await tellSeller(order as never, "disputed", (data as any).id)
  await notifyOfficeOfDispute(order, reason)
  return { dispute: data }
}, false, { name: "dispute", limit: 5, windowSeconds: 600 })
