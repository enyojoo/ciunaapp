import { formatCurrency } from "@/utils/currency"
import type { Step } from "@/components/records/record-ui"
import { type CombinedTransaction, formatTimestamp, officeServiceBadgeLabel } from "@/components/transactions/transaction-lib"

/** How a record reads in a list, the side sheet and the full page. Only what the record says: no guessed times. */

export const providerName = (t: CombinedTransaction) =>
  t.payment_provider === "yookassa" ? "YooKassa" : t.payment_provider === "bitbanker" ? "Bitbanker" : t.payment_provider || "—"

export const routeText = (t: CombinedTransaction) =>
  t.type === "send" ? `${t.send_currency} → ${t.receive_currency}` : officeServiceBadgeLabel(t)

export function payout(t: CombinedTransaction): string {
  if (t.type === "hub") return String(t.hub_snapshot?.productTitle || "Hub order")
  if (t.receive_amount == null || !t.receive_currency) return "—"
  return formatCurrency(t.receive_amount, t.receive_currency)
}

export const rateText = (t: CombinedTransaction) =>
  t.exchange_rate ? `1 ${t.send_currency} = ${t.exchange_rate} ${t.receive_currency}` : "—"

export function transactionSteps(t: CombinedTransaction): Step[] {
  const s = t.status
  const at = (v?: string) => (v ? formatTimestamp(v) : undefined)
  const steps: Step[] = [{ title: t.type === "referral_payout" ? "Payout requested" : t.type === "hub" ? "Order placed" : "Transfer created", meta: at(t.created_at), state: "done" }]

  if (s === "failed" || s === "cancelled" || s === "refunded") {
    steps.push({ title: s === "failed" ? "Failed" : s === "cancelled" ? "Cancelled" : "Refunded", meta: at(t.updated_at), state: "now" })
    return steps
  }

  const completed = s === "completed" || s === "deposited"
  if (t.type !== "referral_payout") {
    const paid = s !== "pending"
    steps.push({
      title: paid ? "Payment received" : "Waiting for payment",
      meta: t.payment_provider ? [providerName(t), t.gateway_status?.replace(/_/g, " ")].filter(Boolean).join(" · ") : undefined,
      state: paid ? "done" : "now",
    })
  }
  if (s === "converting" || s === "converted") steps.push({ title: s === "converting" ? "Converting" : "Converted", state: s === "converting" ? "now" : "done" })
  const last = t.type === "hub" ? "Order completed" : t.type === "referral_payout" ? "Paid out" : "Delivered to recipient"
  const waitingOnly = s === "pending" && t.type !== "referral_payout"
  steps.push({ title: last, meta: completed ? at(t.completed_at) : undefined, state: completed ? "done" : waitingOnly || s === "converting" ? "todo" : "now" })
  return steps
}
