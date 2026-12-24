import { formatCurrency } from "@/utils/currency"
import type { Step } from "@/components/records/record-ui"
import { type CombinedTransaction, formatTimestamp, officeServiceBadgeLabel } from "@/components/transactions/transaction-lib"
import { t } from "@/lib/i18n"

/** How a record reads in a list, the side sheet and the full page. Only what the record says: no guessed times. */

export const providerName = (tx: CombinedTransaction) =>
  tx.payment_provider === "yookassa" ? "YooKassa" : tx.payment_provider === "bitbanker" ? "Bitbanker" : tx.payment_provider || "—"

export const routeText = (tx: CombinedTransaction) =>
  tx.type === "send" ? `${tx.send_currency} → ${tx.receive_currency}` : officeServiceBadgeLabel(tx)

export function payout(tx: CombinedTransaction): string {
  if (tx.type === "hub") return String(tx.hub_snapshot?.productTitle || t("Hub order"))
  if (tx.receive_amount == null || !tx.receive_currency) return "—"
  return formatCurrency(tx.receive_amount, tx.receive_currency)
}

export const rateText = (tx: CombinedTransaction) =>
  tx.exchange_rate ? `1 ${tx.send_currency} = ${tx.exchange_rate} ${tx.receive_currency}` : "—"

export function transactionSteps(tx: CombinedTransaction): Step[] {
  const s = tx.status
  const at = (v?: string) => (v ? formatTimestamp(v) : undefined)
  const steps: Step[] = [{ title: tx.type === "referral_payout" ? t("Payout requested") : tx.type === "hub" ? t("Order placed") : t("Transfer created"), meta: at(tx.created_at), state: "done" }]

  if (s === "failed" || s === "cancelled" || s === "refunded") {
    steps.push({ title: s === "failed" ? t("Failed") : s === "cancelled" ? t("Cancelled") : t("Refunded"), meta: at(tx.updated_at), state: "now" })
    return steps
  }

  const completed = s === "completed" || s === "deposited"
  if (tx.type !== "referral_payout") {
    const paid = s !== "pending"
    steps.push({
      title: paid ? t("Payment received") : t("Waiting for payment"),
      meta: tx.payment_provider ? [providerName(tx), tx.gateway_status?.replace(/_/g, " ")].filter(Boolean).join(" · ") : undefined,
      state: paid ? "done" : "now",
    })
  }
  if (s === "converting" || s === "converted") steps.push({ title: s === "converting" ? t("Converting") : t("Converted##status"), state: s === "converting" ? "now" : "done" })
  const last = tx.type === "hub" ? t("Order completed") : tx.type === "referral_payout" ? t("Paid out") : t("Delivered to recipient")
  const waitingOnly = s === "pending" && tx.type !== "referral_payout"
  steps.push({ title: last, meta: completed ? at(tx.completed_at) : undefined, state: completed ? "done" : waitingOnly || s === "converting" ? "todo" : "now" })
  return steps
}
