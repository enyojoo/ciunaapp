import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isUuid } from "@/lib/merchant/office"
import { checkAction, marketplaceCall, officeOrder, tellSeller } from "@/lib/marketplace/office-actions"
import { getOrder, MarketplaceError } from "@/lib/marketplace/service"
import { assertRefundAmount, createRefundService, providerRefundsEnabled } from "@/lib/marketplace/refunds"

export const dynamic = "force-dynamic"

async function checkYooKassaAmount(db: any, order: { id: string; snapshot: any }, amount: number, key: string) {
  const paid = await db.from("marketplace_attempts").select("id,rail").eq("order_id", order.id).eq("state", "succeeded").limit(1)
  check(paid.error)
  const attempt = paid.data?.[0]
  if (attempt?.rail !== "yookassa") return
  const rows = await db.from("marketplace_refunds").select("*").eq("order_id", order.id)
  check(rows.error)
  // the same key is a repeat of this refund, not another one
  const used = ((rows.data || []) as any[])
    .filter((r) => (r.payment_attempt_id ?? r.attempt_id) === attempt.id && r.request_key !== key)
    .reduce((n, r) => n + Number(r.amount), 0)
  const total = Number(order.snapshot.totals.total)
  // more than what is left is refused by the database with REFUND_EXCEEDS_PAID
  if (amount <= total - used) assertRefundAmount(amount, total, used)
}

/**
 * Cancel and/or refund an accepted, in-progress or fulfilled order or booking (finance.manage).
 * Body: { amount: number, reason: string, cancel: boolean, idempotencyKey: string, recoverFromSeller?: boolean (default true), disputeId?: string }
 * `amount` is in the order's payment currency; 0 is allowed only with cancel: true. The same key returns the same refund.
 * For YooKassa payments the amount must be at least 1 RUB and leave either 0 or at least 1 RUB.
 * A declined provider refund comes back as providerRefund { error: "REFUND_DECLINED", details: { party, reason, retryAllowed } };
 * a refusal (for example too old a payment) as { error: "PROVIDER_REFUND_REJECTED", details: { code, description } }.
 * The refund is created "pending"; record that the money was returned with the order's `refund` action.
 * viaProvider: true also sends the money through YooKassa (needs YOOKASSA_REFUNDS_ENABLED=true and a YooKassa payment).
 * If that call fails the refund stays pending: retry with actions { action: "refund", refundId, viaProvider: true }.
 * -> { refundId: string | null, order, providerRefund?: { state, providerRefundId } | { error } }
 */
export const POST = adminRoute("finance.manage", async (req, admin, params) => {
  const b = await readJson(req)
  const amount = Number(b.amount)
  const reason = String(b.reason ?? "").trim()
  const key = String(b.idempotencyKey ?? "")
  const cancel = b.cancel === true
  assert(Number.isFinite(amount) && amount >= 0 && b.amount !== "" && b.amount !== null, "REFUND_AMOUNT_INVALID", 422)
  assert(reason.length >= 5 && reason.length <= 1000, "REASON_REQUIRED", 422)
  assert(key.length >= 8 && key.length <= 128, "INVALID_IDEMPOTENCY_KEY", 400)
  assert(b.viaProvider !== true || providerRefundsEnabled(), "PROVIDER_REFUNDS_DISABLED", 409)
  assert(!b.disputeId || isUuid(String(b.disputeId)), "DISPUTE_NOT_FOUND", 404)
  const db = createServerClient()
  const order = await officeOrder(params.id, db)
  // YooKassa payments have a smallest refund (1 RUB) and may not be left with less than 1 RUB.
  if (amount > 0 && order.snapshot?.totals?.payCurrency === "RUB") await marketplaceCall(checkYooKassaAmount(db, order, amount, key))
  const { data, error } = await db.rpc("marketplace_office_refund", {
    p_order: order.id, p_actor: admin.id, p_amount: amount, p_reason: reason, p_cancel: cancel, p_key: key,
    p_recover: b.recoverFromSeller !== false,
  })
  checkAction(error)
  const refundId = (data as string | null) ?? null
  if (b.disputeId && refundId) {
    check((await db.from("order_disputes").update({ refund_id: refundId, updated_at: new Date().toISOString() }).eq("id", String(b.disputeId)).eq("order_id", order.id)).error)
  }
  await audit({
    actorKind: "admin", actorId: admin.id, actorRole: admin.role, merchantId: order.merchant_id,
    action: cancel ? "order.cancelled_by_office" : "order.refund_approved", entityType: "marketplace_order", entityId: order.id,
    details: { amount, currency: order.snapshot?.totals?.payCurrency, reason, refundId, recoverFromSeller: b.recoverFromSeller !== false, key },
  })
  await tellSeller(order, cancel ? "cancelled" : "refunded", key)
  let providerRefund: Record<string, unknown> | undefined
  if (b.viaProvider === true && refundId) {
    try {
      providerRefund = { ...(await createRefundService()(order.id, refundId, admin.id)) }
    } catch (e) {
      providerRefund = e instanceof MarketplaceError ? { error: e.code, ...(e.details ? { details: e.details } : {}) } : { error: "PROVIDER_REFUND_FAILED" }
    }
    await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, merchantId: order.merchant_id, action: "order.provider_refund", entityType: "marketplace_order", entityId: order.id, details: { refundId, providerRefund } })
  }
  return { refundId, ...(providerRefund ? { providerRefund } : {}), order: await marketplaceCall(getOrder(order.id, undefined, true)) }
})
