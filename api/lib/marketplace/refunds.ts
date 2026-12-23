/**
 * Returns a pending marketplace refund through YooKassa. Off unless YOOKASSA_REFUNDS_ENABLED=true, and only when
 * Office asks for it (`viaProvider`), so a refund already sent by hand is never sent twice.
 * Safe to repeat: an earlier provider refund is found first, and the Idempotence-Key is the refund row's id.
 */
import { db, assert, check, transition, MarketplaceError } from "./service"
import { provider } from "./payments"
import { isMissingSchemaError } from "@/lib/safe-select"

export const providerRefundsEnabled = () => process.env.YOOKASSA_REFUNDS_ENABLED === "true"

const defaultDependencies = { db, transition, provider }

export function createRefundService(overrides: Partial<typeof defaultDependencies> = {}) {
  const { db, transition, provider } = { ...defaultDependencies, ...overrides }

  async function remember(id: string, providerRefundId: string, status: string) {
    const { error } = await db().from("marketplace_refunds").update({ provider_refund_id: providerRefundId, provider_status: status }).eq("id", id)
    // The columns arrive with office-order-actions.sql; without them the description lookup still finds the refund.
    if (error && !isMissingSchemaError(error)) check(error)
  }

  return async function refundViaProvider(orderId: string, refundId: string, actorId: string): Promise<{ state: "completed" | "pending"; providerRefundId: string | null }> {
    assert(providerRefundsEnabled(), "PROVIDER_REFUNDS_DISABLED")
    const found = await db().from("marketplace_refunds").select("*").eq("id", refundId).eq("order_id", orderId).maybeSingle()
    check(found.error)
    const refund = found.data as any
    assert(refund, "REFUND_NOT_FOUND", 404)
    if (refund.state === "completed") return { state: "completed", providerRefundId: refund.provider_refund_id ?? null }

    const attemptId = refund.payment_attempt_id ?? refund.attempt_id
    const attempt = await db().from("marketplace_attempts").select("rail,provider_id").eq("id", attemptId).maybeSingle()
    check(attempt.error)
    const paymentId = (attempt.data as any)?.provider_id as string | undefined
    assert((attempt.data as any)?.rail === "yookassa" && paymentId, "PROVIDER_REFUND_UNSUPPORTED")

    const value = Number(refund.amount).toFixed(2)
    const description = `refund:${refund.id}`
    let remote: any
    try {
      if (refund.provider_refund_id) remote = await provider(`/refunds/${encodeURIComponent(refund.provider_refund_id)}`)
      else {
        const list: any = await provider(`/refunds?payment_id=${encodeURIComponent(paymentId)}&limit=100`)
        remote = (list?.items || []).find((r: any) => r.description === description)
        remote ??= await provider("/refunds", {
          method: "POST",
          headers: { "Idempotence-Key": refund.id },
          body: JSON.stringify({ payment_id: paymentId, amount: { value, currency: refund.currency }, description }),
        })
      }
    } catch (e) {
      if (e instanceof MarketplaceError) throw e
      console.error("provider refund failed", e instanceof Error ? e.message : "unknown")
      throw new MarketplaceError("PROVIDER_REFUND_FAILED", 502)
    }
    assert(remote?.id && remote.payment_id === paymentId && Number(remote.amount?.value) === Number(value) && remote.amount?.currency === refund.currency, "REFUND_MISMATCH")
    assert(remote.status !== "canceled", "REFUND_DECLINED")
    await remember(refund.id, remote.id, remote.status)
    if (remote.status !== "succeeded") return { state: "pending", providerRefundId: remote.id }
    await transition(orderId, "refund", actorId, { refundId: refund.id, amount: refund.amount, currency: refund.currency, reference: remote.id })
    return { state: "completed", providerRefundId: remote.id }
  }
}
