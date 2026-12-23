import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { isMissingFeature } from "@/lib/marketplace/office-actions"

export const dynamic = "force-dynamic"

const STATUSES = ["active", "open", "under_review", "resolved", "rejected", "all"]

/**
 * Customer disputes, oldest first for the active ones (orders.manage). GET ?status=active|open|under_review|resolved|rejected|all
 * -> { available, disputes: [{ ...dispute, order: { id, public_id, line, payment_state, fulfillment_state, total, currency } }] }
 */
export const GET = adminRoute("orders.manage", async (req) => {
  const status = new URL(req.url).searchParams.get("status") || "active"
  assert(STATUSES.includes(status), "INVALID_STATUS")
  const db = createServerClient()
  let q: any = db.from("order_disputes").select("*")
  if (status === "active") q = q.in("status", ["open", "under_review"])
  else if (status !== "all") q = q.eq("status", status)
  const { data, error } = await q.order("created_at", { ascending: status === "active" || status === "open" }).limit(200)
  if (isMissingFeature(error)) return { available: false, disputes: [] }
  check(error)
  const rows = (data || []) as any[]
  const orders = rows.length
    ? await db.from("marketplace_orders").select("id,public_id,line,payment_state,fulfillment_state,snapshot").in("id", [...new Set(rows.map((r) => r.order_id))])
    : { data: [], error: null }
  check(orders.error)
  const byId = new Map(((orders.data || []) as any[]).map((o) => [o.id, { id: o.id, public_id: o.public_id, line: o.line, payment_state: o.payment_state, fulfillment_state: o.fulfillment_state, total: o.snapshot?.totals?.total, currency: o.snapshot?.totals?.payCurrency }]))
  return { available: true, disputes: rows.map((r) => ({ ...r, order: byId.get(r.order_id) ?? null })) }
})
