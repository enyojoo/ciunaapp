import type { SupabaseClient } from "@supabase/supabase-js"
import { roundMoney } from "@/utils/currency"
import { getInvoice } from "./invoices"
import { paidAmountMatches, readConversion, readInvoiceOutcome } from "./invoice-status"
import { currentDeskRate } from "./requote"
import { RATE_LOCK_GRACE_MS, settleOnReceivedUsdt } from "./settlement"
import { reportError } from "@/lib/error-report"

export type ReconcileDeps = {
  fetchInvoice: typeof getInvoice
  deskRate: (receiveCurrency: string) => Promise<number | null>
  now: () => number
}
const defaultDeps: ReconcileDeps = { fetchInvoice: getInvoice, deskRate: currentDeskRate, now: () => Date.now() }

/**
 * Applies an invoice webhook to its Send transfer. The webhook only says "look at invoice X": the invoice is read back from
 * Bitbanker (falling back to the body) and its status and amount decide what happens. Safe to run again for the same invoice.
 *
 * Every payment is honoured. The QR cannot be cancelled at Bitbanker, so a payment can arrive after the customer cancelled or
 * the transfer timed out: that transfer is brought back to processing, never refunded. When the conversion is known, the
 * amount the recipient gets is settled on the USDT that actually arrived (settlement.ts).
 * Returns what it did, for the log and the tests.
 */
export async function reconcileInvoice(
  admin: SupabaseClient,
  payload: Record<string, unknown>,
  fetchInvoiceOrDeps: typeof getInvoice | Partial<ReconcileDeps> = {},
): Promise<string> {
  const deps: ReconcileDeps = typeof fetchInvoiceOrDeps === "function" ? { ...defaultDeps, fetchInvoice: fetchInvoiceOrDeps } : { ...defaultDeps, ...fetchInvoiceOrDeps }
  const invoiceId = String(payload.id ?? payload.invoice_id ?? "").trim()
  if (!invoiceId) return "no_invoice_id"

  let invoice: Record<string, unknown> = payload
  try {
    const fetched = await deps.fetchInvoice({ id: invoiceId })
    const record = Array.isArray(fetched) ? fetched[0] : fetched
    if (record) invoice = record as Record<string, unknown>
  } catch {
    // the signed webhook body is a good enough source
  }

  const { data: tx } = await admin
    .from("transactions")
    .select("transaction_id, status, payment_provider, total_amount, send_quote_id, receive_amount, receive_currency, rate_locked_until, settlement_metadata")
    .eq("gateway_payment_id", invoiceId)
    .maybeSingle()
  if (!tx || tx.payment_provider !== "bitbanker") return "unknown_invoice"

  const { data: attempt } = await admin
    .from("bitbanker_payment_attempts")
    .select("sbp_payable_amount")
    .eq("bitbanker_invoice_id", invoiceId)
    .maybeSingle()
  const expected = Number((attempt as { sbp_payable_amount?: number | string } | null)?.sbp_payable_amount ?? tx.total_amount)

  const outcome = readInvoiceOutcome(invoice)
  const conversion = readConversion(invoice)
  const now = deps.now()
  const nowIso = new Date(now).toISOString()
  const update: Record<string, unknown> = { bitbanker_conversion_snapshot: invoice, updated_at: nowIso }
  let attemptStatus: "paid" | "failed" | "expired" | null = null
  let result = "recorded"

  if (outcome.state === "paid") {
    if (!paidAmountMatches(outcome.payedAmount, expected)) {
      // Money arrived but not the amount asked for: a person must decide. Nothing moves forward.
      update.gateway_status = "amount_mismatch"
      result = "amount_mismatch"
      void reportError({ source: "api", message: `Bitbanker paid amount ${outcome.payedAmount} is below ${expected} for ${tx.transaction_id}`, route: "webhooks/bitbanker/payments" })
    } else {
      // Honour the payment whatever state the transfer was in. A closed or cancelled transfer comes back to life.
      const revived = tx.status === "cancelled"
      if (tx.status === "pending" || revived) update.status = "processing"
      attemptStatus = "paid"
      update.gateway_status = conversion.done ? "converted" : "paid"
      result = revived ? "paid_revived" : conversion.done ? "paid_converted" : tx.status === "pending" ? "paid" : "already_paid"

      if (conversion.done && conversion.usdtReceived != null) {
        // Settle on what actually arrived. Inside the rate guarantee the quoted amount stands; after it, the recipient gets
        // the quoted amount only if the USDT that arrived still covers it.
        const originalReceive = Number((tx.settlement_metadata as { repricing?: { originalReceive?: number } } | null)?.repricing?.originalReceive ?? tx.receive_amount)
        const lockedUntil = tx.rate_locked_until ? new Date(tx.rate_locked_until).getTime() : null
        const withinRateLock = !revived && lockedUntil != null && now <= lockedUntil + RATE_LOCK_GRACE_MS
        let desk: number | null = null
        try {
          desk = await deps.deskRate(String(tx.receive_currency))
        } catch {
          desk = null
        }
        if (!desk) {
          // No desk rate to settle against: leave the amount alone and tell Office.
          void reportError({ source: "api", message: `No USDT desk rate for ${tx.receive_currency} to settle ${tx.transaction_id}`, route: "webhooks/bitbanker/payments" })
        } else {
          const s = settleOnReceivedUsdt({ originalReceive, deskLocalPerUsdt: desk, receivedUsdt: conversion.usdtReceived, withinRateLock })
          const previous = (tx.settlement_metadata as Record<string, unknown> | null) || {}
          update.settlement_metadata = {
            ...previous,
            usdt: { required: s.requiredUsdt, received: s.receivedUsdt, absorbedShortfall: s.absorbedShortfallUsdt, withinRateLock, revived },
            ...(s.repriced ? { repricing: { originalReceive: roundMoney(originalReceive), receive: s.receiveAmount, currency: tx.receive_currency, deskRate: desk } } : {}),
          }
          if (s.repriced) update.receive_amount = s.receiveAmount
          if (s.absorbedShortfallUsdt > 0) update.gateway_status = "usdt_shortfall"
          if (s.repriced) result = "repriced"
          else if (s.absorbedShortfallUsdt > 0) result = "usdt_shortfall"
          if (s.repriced || s.absorbedShortfallUsdt > 0) {
            void reportError({ source: "api", message: `Bitbanker USDT ${s.repriced ? "repriced" : "shortfall absorbed"} for ${tx.transaction_id}: received ${s.receivedUsdt}, quoted payout needs ${s.requiredUsdt}`, route: "webhooks/bitbanker/payments" })
          }
        }
      }
    }
  } else if (outcome.state === "authorized") {
    // Approved by the bank but not confirmed yet: no funds are treated as received until it is captured.
    update.gateway_status = "authorized"
    result = "authorized"
  } else if (outcome.state === "failed" || outcome.state === "expired") {
    update.gateway_status = outcome.state
    attemptStatus = outcome.state
    result = outcome.state
    // A QR that was refused or ran out can no longer be paid: close the transfer so the customer can start again.
    if (tx.status === "pending") update.status = "cancelled"
  }

  const { error } = await admin.from("transactions").update(update).eq("gateway_payment_id", invoiceId)
  if (error) throw new Error(error.message)
  if (attemptStatus) {
    await admin.from("bitbanker_payment_attempts").update({ status: attemptStatus, updated_at: nowIso }).eq("bitbanker_invoice_id", invoiceId)
  }
  return result
}
