/**
 * Returns a pending marketplace refund through YooKassa. Off unless YOOKASSA_REFUNDS_ENABLED=true, and only when
 * Office asks for it (`viaProvider`), so a refund already sent by hand is never sent twice.
 *
 * Never refunds twice: every refund made for a row carries the description `refund:<row id>`, and all of the payment's
 * refunds are read before a new one is created (YooKassa honours an Idempotence-Key for 24 hours only). A refund the
 * provider cancelled can be tried again; each try has its own key.
 *
 * Completion also arrives by the `refund.succeeded` webhook (`confirmRefund`), which re-reads the refund from YooKassa.
 */
import { db, assert, check, transition, MarketplaceError } from "./service"
import { provider, ProviderError } from "./payments"
import { isMissingSchemaError } from "@/lib/safe-select"

export const providerRefundsEnabled = () => process.env.YOOKASSA_REFUNDS_ENABLED === "true"

/** YooKassa's smallest partial refund, and the smallest amount a payment may be left with (unless it is zero). */
export const MIN_REFUND_RUB = 1

export function assertRefundAmount(amount: number, paid: number, alreadyRefunded: number) {
  const left = Math.round((paid - alreadyRefunded - amount) * 100) / 100
  assert(amount >= MIN_REFUND_RUB, "REFUND_BELOW_MINIMUM", 422)
  assert(left <= 0 || left >= MIN_REFUND_RUB, "REFUND_REMAINDER_BELOW_MINIMUM", 422)
}

const PAGE_LIMIT = 50

export interface RefundOutcome {
  state: "completed" | "pending"
  providerRefundId: string | null
}

const defaultDependencies = { db, transition, provider }
type Deps = typeof defaultDependencies

const description = (refundId: string) => `refund:${refundId}`

function matches(remote: any, refund: any, paymentId: string) {
  return Boolean(remote?.id) && remote.payment_id === paymentId && Number(remote.amount?.value) === Number(refund.amount) && remote.amount?.currency === refund.currency
}

export function createRefundService(overrides: Partial<Deps> = {}) {
  const { db, transition, provider } = { ...defaultDependencies, ...overrides }

  async function remember(id: string, remote: any) {
    const base = { provider_refund_id: remote.id, provider_status: remote.status }
    const cancel = { provider_cancel_party: remote.cancellation_details?.party ?? null, provider_cancel_reason: remote.cancellation_details?.reason ?? null }
    const write = (values: Record<string, unknown>) => db().from("marketplace_refunds").update(values).eq("id", id)
    let { error } = await write({ ...base, ...cancel })
    // The reason columns arrive with yookassa-refunds.sql, the others with office-order-actions.sql.
    if (error && isMissingSchemaError(error)) ({ error } = await write(base))
    if (error && !isMissingSchemaError(error)) check(error)
  }

  /** Every refund of a payment. Refuses to guess if there are more than we are willing to read. */
  async function refundsOf(paymentId: string): Promise<any[]> {
    const all: any[] = []
    let cursor: string | undefined
    for (let page = 0; page < PAGE_LIMIT; page++) {
      const q = new URLSearchParams({ payment_id: paymentId, limit: "100" })
      if (cursor) q.set("cursor", cursor)
      const list: any = await provider(`/refunds?${q}`)
      all.push(...(list?.items || []))
      cursor = list?.next_cursor
      if (!cursor) return all
    }
    throw new MarketplaceError("REFUND_LOOKUP_INCOMPLETE", 502)
  }

  async function paymentOf(refund: any): Promise<string> {
    const attempt = await db().from("marketplace_attempts").select("rail,provider_id").eq("id", refund.payment_attempt_id ?? refund.attempt_id).maybeSingle()
    check(attempt.error)
    const paymentId = (attempt.data as any)?.provider_id as string | undefined
    assert((attempt.data as any)?.rail === "yookassa" && paymentId, "PROVIDER_REFUND_UNSUPPORTED")
    return paymentId!
  }

  async function complete(refund: any, remoteId: string, actorId: string | null) {
    await transition(refund.order_id, "refund", actorId, { refundId: refund.id, amount: refund.amount, currency: refund.currency, reference: remoteId })
  }

  async function refundViaProvider(orderId: string, refundId: string, actorId: string): Promise<RefundOutcome> {
    assert(providerRefundsEnabled(), "PROVIDER_REFUNDS_DISABLED")
    const found = await db().from("marketplace_refunds").select("*").eq("id", refundId).eq("order_id", orderId).maybeSingle()
    check(found.error)
    const refund = found.data as any
    assert(refund, "REFUND_NOT_FOUND", 404)
    if (refund.state === "completed") return { state: "completed", providerRefundId: refund.provider_refund_id ?? null }
    assert(refund.currency !== "RUB" || Number(refund.amount) >= MIN_REFUND_RUB, "REFUND_BELOW_MINIMUM", 422)
    const paymentId = await paymentOf(refund)

    let remote: any
    try {
      if (refund.provider_refund_id && refund.provider_status !== "canceled") remote = await provider(`/refunds/${encodeURIComponent(refund.provider_refund_id)}`)
      if (!remote || remote.status === "canceled") {
        const ours = (await refundsOf(paymentId)).filter((r) => r.description === description(refund.id))
        remote = ours.find((r) => r.status === "succeeded") ?? ours.find((r) => r.status !== "canceled")
        if (!remote) {
          const tries = ours.length
          remote = await provider("/refunds", {
            method: "POST",
            // at most 64 characters: the row id, plus the try number after a cancelled try
            headers: { "Idempotence-Key": tries ? `${refund.id}-${tries}` : refund.id },
            body: JSON.stringify({ payment_id: paymentId, amount: { value: Number(refund.amount).toFixed(2), currency: refund.currency }, description: description(refund.id) }),
          })
        }
      }
    } catch (e) {
      if (e instanceof MarketplaceError) throw e
      // A definite refusal (too old, not enough money, method does not allow it) is shown to Office as the provider said it.
      if (e instanceof ProviderError && e.status >= 400 && e.status < 500 && ![408, 409, 429].includes(e.status))
        throw new MarketplaceError("PROVIDER_REFUND_REJECTED", 409, { code: e.providerCode ?? null, description: e.description ?? null })
      console.error("provider refund failed", e instanceof Error ? e.message : "unknown")
      throw new MarketplaceError("PROVIDER_REFUND_FAILED", 502)
    }
    assert(matches(remote, refund, paymentId), "REFUND_MISMATCH")
    await remember(refund.id, remote)
    if (remote.status === "canceled")
      throw new MarketplaceError("REFUND_DECLINED", 409, { party: remote.cancellation_details?.party ?? null, reason: remote.cancellation_details?.reason ?? null, retryAllowed: true })
    if (remote.status !== "succeeded") return { state: "pending", providerRefundId: remote.id }
    await complete(refund, remote.id, actorId)
    return { state: "completed", providerRefundId: remote.id }
  }

  /**
   * For the `refund.succeeded` notification. The body is not trusted: the refund is read from YooKassa by id and must
   * match one of our pending rows. Safe to repeat. Returns the order completed, or null when there was nothing to do.
   */
  async function confirmRefund(providerRefundId: string): Promise<{ orderId: string; refundId: string } | null> {
    const remote: any = await provider(`/refunds/${encodeURIComponent(providerRefundId)}`)
    if (remote?.status !== "succeeded") return null
    let row: any = null
    const byId = await db().from("marketplace_refunds").select("*").eq("provider_refund_id", remote.id).maybeSingle()
    if (byId.error && !isMissingSchemaError(byId.error)) check(byId.error)
    row = byId.data
    const fromDescription = /^refund:([0-9a-f-]{36})$/i.exec(String(remote.description || ""))?.[1]
    if (!row && fromDescription) {
      const found = await db().from("marketplace_refunds").select("*").eq("id", fromDescription).maybeSingle()
      check(found.error)
      row = found.data
    }
    // A refund made in the YooKassa dashboard, or for something that is not a marketplace order.
    if (!row) {
      console.warn("yookassa refund without a matching record", { providerRefundId: remote.id })
      return null
    }
    if (row.state === "completed") return null
    assert(matches(remote, row, await paymentOf(row)), "REFUND_MISMATCH")
    await remember(row.id, remote)
    try {
      await complete(row, remote.id, row.actor_id ?? null)
    } catch (e) {
      // Office or a second notification completed it in between.
      const again = await db().from("marketplace_refunds").select("state").eq("id", row.id).maybeSingle()
      if ((again.data as any)?.state !== "completed") throw e
      return null
    }
    return { orderId: row.order_id, refundId: row.id }
  }

  return Object.assign(refundViaProvider, { confirmRefund })
}
