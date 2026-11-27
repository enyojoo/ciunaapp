/**
 * Reads an invoice (a webhook body or GET /api/v2/invoices) into one decision. Bitbanker statuses, from their document:
 * captured = paid; authorized = approved by the bank but not yet confirmed (can still become cancelled);
 * initiated and pending = waiting for the customer; declined, failed and cancelled = refused; expired = the QR ran out.
 */
export type InvoiceOutcome =
  | { state: "paid"; payedAmount: number | null }
  | { state: "authorized" }
  | { state: "waiting" }
  | { state: "failed" }
  | { state: "expired" }

function num(v: unknown): number | null {
  if (v == null || v === "") return null
  const n = typeof v === "number" ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

export function invoiceStatus(invoice: Record<string, unknown>): string {
  const info = (invoice.sbp_info ?? invoice.sbp_payment) as Record<string, unknown> | undefined
  return String(info?.status ?? invoice.status ?? "").trim().toLowerCase()
}

export function readInvoiceOutcome(invoice: Record<string, unknown>): InvoiceOutcome {
  const status = invoiceStatus(invoice)
  if (status === "captured" || (invoice.payed === true && status !== "authorized" && !["declined", "failed", "cancelled", "expired"].includes(status))) {
    return { state: "paid", payedAmount: num(invoice.payed_amount) ?? num((invoice.sbp_info as Record<string, unknown> | undefined)?.amount) }
  }
  if (status === "authorized") return { state: "authorized" }
  if (status === "declined" || status === "failed" || status === "cancelled") return { state: "failed" }
  if (status === "expired") return { state: "expired" }
  return { state: "waiting" }
}

/** A payment short of the QR amount (by more than two kopecks) is not accepted as paid. */
export function paidAmountMatches(payedAmount: number | null, expected: number): boolean {
  if (payedAmount == null) return true
  return payedAmount + 0.02 >= expected
}

export type ConversionResult = { done: boolean; usdtReceived: number | null; currency: string | null }

/**
 * What the conversion produced. Bitbanker: a non-empty exchange_deal confirms the conversion; the amount to count is
 * volume_take_final (after the taker fee) and take_currency must be USDT.
 */
export function readConversion(invoice: Record<string, unknown>): ConversionResult {
  const deals = (invoice.exchange_deal ?? invoice.exchange) as unknown
  if (!Array.isArray(deals) || deals.length === 0) return { done: false, usdtReceived: null, currency: null }
  let total = 0
  let currency: string | null = null
  for (const d of deals as Record<string, unknown>[]) {
    const cur = String(d.take_currency ?? "").toUpperCase()
    const amount = num(d.volume_take_final ?? d.volume_take)
    if (cur) currency = cur
    if (cur === "USDT" && amount != null) total += amount
  }
  return { done: currency === "USDT", usdtReceived: currency === "USDT" ? total : null, currency }
}

/** Fewer USDT than the payout needs (more than a thousandth of a USDT short). */
export function usdtShort(received: number | null, required: number | null): boolean {
  if (received == null || required == null) return false
  return received + 0.001 < required
}
