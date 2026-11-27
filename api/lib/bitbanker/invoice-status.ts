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
