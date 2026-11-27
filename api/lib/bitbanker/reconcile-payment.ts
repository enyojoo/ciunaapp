import type { SupabaseClient } from "@supabase/supabase-js"
import { getInvoice } from "./invoices"
import { paidAmountMatches, readConversion, readInvoiceOutcome, usdtShort } from "./invoice-status"
import { reportError } from "@/lib/error-report"

/**
 * Applies an invoice webhook to its Send transfer. The webhook only says "look at invoice X": the invoice is read back from
 * Bitbanker (falling back to the body) and its status and amount decide what happens. Safe to run again for the same invoice.
 * Returns what it did, for the log and the tests.
 */
export async function reconcileInvoice(
  admin: SupabaseClient,
  payload: Record<string, unknown>,
  fetchInvoice: typeof getInvoice = getInvoice,
): Promise<string> {
  const invoiceId = String(payload.id ?? payload.invoice_id ?? "").trim()
  if (!invoiceId) return "no_invoice_id"

  let invoice: Record<string, unknown> = payload
  try {
    const fetched = await fetchInvoice({ id: invoiceId })
    const record = Array.isArray(fetched) ? fetched[0] : fetched
    if (record) invoice = record as Record<string, unknown>
  } catch {
    // the signed webhook body is a good enough source
  }

  const { data: tx } = await admin
    .from("transactions")
    .select("transaction_id, status, payment_provider, total_amount, send_quote_id")
    .eq("gateway_payment_id", invoiceId)
    .maybeSingle()
  if (!tx || tx.payment_provider !== "bitbanker") return "unknown_invoice"

  const { data: attempt } = await admin
    .from("bitbanker_payment_attempts")
    .select("sbp_payable_amount")
    .eq("bitbanker_invoice_id", invoiceId)
    .maybeSingle()
  const expected = Number((attempt as { sbp_payable_amount?: number | string } | null)?.sbp_payable_amount ?? tx.total_amount)

  // The rate is not locked between quote and payment, so the USDT that arrives can differ from the prediction. Read what actually
  // arrived and compare it with what the local payout needs: a shortfall is flagged for Office, never hidden.
  const conversion = readConversion(invoice)
  let requiredUsdt: number | null = null
  let predictedUsdt: number | null = null
  if (conversion.done && tx.send_quote_id) {
    const { data: quote } = await admin.from("send_quotes").select("quote_snapshot, predicted_usdt_u").eq("id", tx.send_quote_id).maybeSingle()
    const funding = (quote as { quote_snapshot?: { localFunding?: { usdtRequiredForLocal?: number | string } } } | null)?.quote_snapshot?.localFunding
    requiredUsdt = funding?.usdtRequiredForLocal != null ? Number(funding.usdtRequiredForLocal) : null
    predictedUsdt = (quote as { predicted_usdt_u?: number | string } | null)?.predicted_usdt_u != null ? Number((quote as { predicted_usdt_u: number | string }).predicted_usdt_u) : null
  }
  const short = conversion.done && usdtShort(conversion.usdtReceived, requiredUsdt)
  const paidGatewayStatus = !conversion.done ? "paid" : short ? "usdt_shortfall" : "converted"

  const outcome = readInvoiceOutcome(invoice)
  const now = new Date().toISOString()
  const update: Record<string, unknown> = {
    bitbanker_conversion_snapshot: conversion.done ? { ...invoice, ciuna_check: { predictedUsdt, requiredUsdt, receivedUsdt: conversion.usdtReceived, shortfall: short ? Number(((requiredUsdt ?? 0) - (conversion.usdtReceived ?? 0)).toFixed(6)) : 0 } } : invoice,
    updated_at: now,
  }
  let attemptStatus: "paid" | "failed" | "expired" | null = null
  let result = "recorded"

  if (outcome.state === "paid") {
    if (!paidAmountMatches(outcome.payedAmount, expected)) {
      // Money arrived but not the amount asked for: a person must decide. Nothing moves forward.
      update.gateway_status = "amount_mismatch"
      result = "amount_mismatch"
      void reportError({ source: "api", message: `Bitbanker paid amount ${outcome.payedAmount} is below ${expected} for ${tx.transaction_id}`, route: "webhooks/bitbanker/payments" })
    } else if (tx.status === "pending") {
      update.status = "processing"
      update.gateway_status = paidGatewayStatus
      attemptStatus = "paid"
      result = short ? "usdt_shortfall" : conversion.done ? "paid_converted" : "paid"
    } else if (tx.status === "cancelled") {
      // Paid after the transfer was cancelled or timed out: Office must refund it.
      update.gateway_status = "paid_after_cancel"
      result = "paid_after_cancel"
      void reportError({ source: "api", message: `Bitbanker payment arrived after cancel for ${tx.transaction_id}`, route: "webhooks/bitbanker/payments" })
    } else {
      update.gateway_status = paidGatewayStatus
      attemptStatus = "paid"
      result = short ? "usdt_shortfall" : conversion.done ? "converted" : "already_paid"
    }
    if (short) void reportError({ source: "api", message: `Bitbanker USDT shortfall for ${tx.transaction_id}: received ${conversion.usdtReceived}, payout needs ${requiredUsdt}`, route: "webhooks/bitbanker/payments" })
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
    await admin.from("bitbanker_payment_attempts").update({ status: attemptStatus, updated_at: now }).eq("bitbanker_invoice_id", invoiceId)
  }
  return result
}
