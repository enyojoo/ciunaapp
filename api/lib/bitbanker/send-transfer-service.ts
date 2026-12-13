import type { SupabaseClient } from "@supabase/supabase-js"
import { generateTransactionId } from "@/lib/transaction-id"
import { roundMoney } from "@/utils/currency"
import { BitbankerApiError, isTransientBitbankerError } from "./client"
import { getOrCreateClientRef } from "./db"
import { createBitbankerSendInvoice, readSbpQrPayload } from "./invoices"
import { getOpenQuote } from "./send-quote-service"
import { SendQuoteError, SEND_QUOTE_ERROR_CODE } from "./send-quote-errors"
import { bitbankerErrorCode } from "./error-map"
import { getPartnerClient, readVerifiedForSbp } from "./partner-clients"
import { assertWithinSbpLimits } from "./sbp-limits"

/** Bitbanker must see a registered partner client with `is_verified_for_sbp` (local DB flags are not enough). */
async function assertPartnerClientReadyForSbpInvoice(clientId: string, _localVerified: boolean): Promise<void> {
  try {
    const remote = await getPartnerClient(clientId)
    if (readVerifiedForSbp(remote)) return
    throw new SendQuoteError(
      SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED,
      "Complete identity verification before paying by SBP.",
    )
  } catch (e) {
    if (e instanceof SendQuoteError) throw e
    if (e instanceof BitbankerApiError && bitbankerErrorCode(e) === SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED) {
      throw new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED, "Complete identity verification before paying by SBP.")
    }
    throw new SendQuoteError(
      SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED,
      "Complete identity verification before paying by SBP.",
    )
  }
}

export async function acceptSendQuoteAndCreateInvoice(
  admin: SupabaseClient,
  params: { userId: string; quoteId: string; idempotencyKey: string; acknowledgeLastChance?: boolean },
) {
  const quote = await getOpenQuote(admin, params.quoteId, params.userId)
  const ref = await getOrCreateClientRef(admin, params.userId)

  const { data: existingAttempt } = await admin
    .from("bitbanker_payment_attempts")
    .select("*")
    .eq("idempotency_key", params.idempotencyKey)
    .maybeSingle()

  if (existingAttempt?.status === "pending" && !existingAttempt.bitbanker_invoice_id) {
    return finishAttemptFromPendingInvoice(admin, quote, params.userId, existingAttempt, params.idempotencyKey)
  }

  if (existingAttempt?.bitbanker_invoice_id) {
    let transaction = null as Record<string, unknown> | null
    if (existingAttempt.transaction_id) {
      const { data: existingTx } = await admin
        .from("transactions")
        .select("*")
        .eq("id", existingAttempt.transaction_id)
        .maybeSingle()
      transaction = existingTx
    }
    if (!transaction) {
      transaction = await insertTransactionFromQuote(admin, quote, params.userId, existingAttempt)
    }
    const sbpPayload = existingAttempt.sbp_payload as Record<string, unknown> | null
    const sbp = sbpPayload ? readSbpQrPayload(sbpPayload) : { link: null, qrData: null, amount: existingAttempt.sbp_payable_amount }
    return {
      transaction: {
        ...transaction,
        gateway_payment_id: existingAttempt.bitbanker_invoice_id,
        gateway_confirmation_url: sbp.link,
      },
      payment: {
        amount: roundMoney(Number(sbp.amount ?? existingAttempt.sbp_payable_amount)),
        currency: "RUB",
        link: sbp.link,
        qrData: sbp.qrData,
        invoiceId: existingAttempt.bitbanker_invoice_id,
      },
      reused: true,
    }
  }

  // A QR cannot be cancelled at the bank and four unpaid ones in a row get the customer blocked. So an open request for the same
  // money to the same person is handed back instead of creating another QR.
  const open = await findOpenSbpTransfer(admin, params.userId, quote)
  if (open) return open

  await assertPartnerClientReadyForSbpInvoice(ref.client_id, ref.is_verified_for_sbp)
  await assertWithinSbpLimits(admin, params.userId, Number(quote.total_amount), { acknowledgeLastChance: params.acknowledgeLastChance })

  const { data: pendingAttempt, error: attemptErr } = await admin
    .from("bitbanker_payment_attempts")
    .insert({
      send_quote_id: quote.id,
      idempotency_key: params.idempotencyKey,
      status: "pending",
    })
    .select("*")
    .single()

  if (attemptErr) throw attemptErr

  let invoice: Record<string, unknown>
  try {
    invoice = (await createBitbankerSendInvoice(
      {
        partnerClientExternalId: ref.client_id,
        invoiceBaseB: quote.invoice_base_b,
        description: `Ciuna send quote ${quote.id}`,
      },
      params.idempotencyKey,
    )) as Record<string, unknown>
  } catch (e) {
    // A timeout or 5xx leaves the attempt pending: the next try repeats the call with the same Idempotency-Key, which cannot double-create.
    if (!isTransientBitbankerError(e)) await admin.from("bitbanker_payment_attempts").update({ status: "failed" }).eq("id", pendingAttempt.id)
    if (e instanceof BitbankerApiError) {
      const mapped = bitbankerErrorCode(e)
      if (mapped === SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED) {
        throw new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED, "Complete identity verification before paying by SBP.")
      }
      const bodyCode =
        e.body && typeof e.body === "object" && !Array.isArray(e.body)
          ? String((e.body as Record<string, unknown>).code || "")
          : ""
      if (bodyCode === "BadRequestParameters") {
        throw new SendQuoteError(
          SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED,
          "Complete identity verification before paying by SBP.",
        )
      }
    }
    throw e
  }

  const invoiceId = String(invoice.id ?? "").trim()
  const sbp = readSbpQrPayload(invoice)
  const payable = sbp.amount ?? quote.total_amount
  if (Math.abs(Number(payable) - Number(quote.total_amount)) > 0.02) {
    await admin
      .from("bitbanker_payment_attempts")
      .update({
        status: "failed",
        bitbanker_invoice_id: invoiceId || null,
        sbp_payload: invoice,
      })
      .eq("id", pendingAttempt.id)
    throw new Error("Payable amount mismatch; quote must be refreshed")
  }

  await admin
    .from("bitbanker_payment_attempts")
    .update({
      bitbanker_invoice_id: invoiceId,
      sbp_payable_amount: payable,
      sbp_payload: invoice,
      status: "invoice_created",
    })
    .eq("id", pendingAttempt.id)

  const transaction = await insertTransactionFromQuote(admin, quote, params.userId, {
    ...pendingAttempt,
    bitbanker_invoice_id: invoiceId,
    sbp_payable_amount: payable,
    sbp_payload: invoice,
  })

  await admin
    .from("bitbanker_payment_attempts")
    .update({ transaction_id: transaction.id })
    .eq("id", pendingAttempt.id)

  await admin
    .from("send_quotes")
    .update({ status: "accepted", accepted_at: new Date().toISOString() })
    .eq("id", quote.id)

  return {
    transaction: {
      ...transaction,
      gateway_payment_id: invoiceId,
      gateway_confirmation_url: sbp.link,
    },
    payment: {
      amount: roundMoney(Number(payable)),
      currency: "RUB",
      link: sbp.link,
      qrData: sbp.qrData,
      invoiceId,
    },
    reused: false,
  }
}

async function finishAttemptFromPendingInvoice(
  admin: SupabaseClient,
  quote: Record<string, unknown>,
  userId: string,
  attempt: Record<string, unknown>,
  idempotencyKey: string,
) {
  const ref = await getOrCreateClientRef(admin, userId)
  await assertPartnerClientReadyForSbpInvoice(ref.client_id, ref.is_verified_for_sbp)

  let invoice: Record<string, unknown>
  try {
    invoice = (await createBitbankerSendInvoice(
      {
        partnerClientExternalId: ref.client_id,
        invoiceBaseB: Number(quote.invoice_base_b),
        description: `Ciuna send quote ${quote.id}`,
      },
      idempotencyKey,
    )) as Record<string, unknown>
  } catch (e) {
    if (!isTransientBitbankerError(e)) await admin.from("bitbanker_payment_attempts").update({ status: "failed" }).eq("id", attempt.id)
    if (e instanceof BitbankerApiError) {
      const mapped = bitbankerErrorCode(e)
      if (mapped === SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED) {
        throw new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED, "Complete identity verification before paying by SBP.")
      }
      const bodyCode =
        e.body && typeof e.body === "object" && !Array.isArray(e.body)
          ? String((e.body as Record<string, unknown>).code || "")
          : ""
      if (bodyCode === "BadRequestParameters") {
        throw new SendQuoteError(
          SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED,
          "Complete identity verification before paying by SBP.",
        )
      }
    }
    throw e
  }

  return finishInvoiceAttempt(admin, quote, userId, attempt, invoice)
}

function finishInvoiceAttempt(
  admin: SupabaseClient,
  quote: Record<string, unknown>,
  userId: string,
  attempt: Record<string, unknown>,
  invoice: Record<string, unknown>,
) {
  const invoiceId = String(invoice.id ?? "").trim()
  const sbp = readSbpQrPayload(invoice)
  const payable = sbp.amount ?? quote.total_amount
  if (Math.abs(Number(payable) - Number(quote.total_amount)) > 0.02) {
    return admin
      .from("bitbanker_payment_attempts")
      .update({ status: "failed", bitbanker_invoice_id: invoiceId || null, sbp_payload: invoice })
      .eq("id", attempt.id)
      .then(() => {
        throw new Error("Payable amount mismatch; quote must be refreshed")
      })
  }

  return (async () => {
    await admin
      .from("bitbanker_payment_attempts")
      .update({
        bitbanker_invoice_id: invoiceId,
        sbp_payable_amount: payable,
        sbp_payload: invoice,
        status: "invoice_created",
      })
      .eq("id", attempt.id)

    const transaction = await insertTransactionFromQuote(admin, quote, userId, {
      ...attempt,
      bitbanker_invoice_id: invoiceId,
      sbp_payable_amount: payable,
      sbp_payload: invoice,
    })

    await admin.from("bitbanker_payment_attempts").update({ transaction_id: transaction.id }).eq("id", attempt.id)

    await admin
      .from("send_quotes")
      .update({ status: "accepted", accepted_at: new Date().toISOString() })
      .eq("id", quote.id)

    return {
      transaction: {
        ...transaction,
        gateway_payment_id: invoiceId,
        gateway_confirmation_url: sbp.link,
      },
      payment: {
        amount: roundMoney(Number(payable)),
        currency: "RUB",
        link: sbp.link,
        qrData: sbp.qrData,
        invoiceId,
      },
      reused: false,
    }
  })()
}

async function insertTransactionFromQuote(
  admin: SupabaseClient,
  quote: Record<string, unknown>,
  userId: string,
  attempt: Record<string, unknown>,
) {
  const invoiceId = String(attempt.bitbanker_invoice_id ?? "").trim()
  const sbp = attempt.sbp_payload ? readSbpQrPayload(attempt.sbp_payload as Record<string, unknown>) : { link: null }

  const transactionId = generateTransactionId()
  const { data: transaction, error: txErr } = await admin
    .from("transactions")
    .insert({
      transaction_id: transactionId,
      user_id: userId,
      recipient_id: quote.recipient_id,
      send_amount: quote.send_amount,
      send_currency: quote.send_currency,
      receive_amount: quote.receive_amount,
      receive_currency: quote.receive_currency,
      exchange_rate: quote.exchange_rate,
      fee_amount: quote.fee_amount,
      fee_type: quote.fee_type,
      total_amount: quote.total_amount,
      payment_processing_fee: quote.payment_processing_fee,
      fulfillment_type: quote.fulfillment_type,
      logistics_fee_amount: quote.logistics_fee_amount,
      delivery_address_line: quote.delivery_address_line,
      delivery_phone: quote.delivery_phone,
      delivery_address_id: quote.delivery_address_id,
      send_quote_id: quote.id,
      payment_provider: "bitbanker",
      status: "pending",
      gateway_payment_id: invoiceId || null,
      gateway_status: invoiceId ? "pending" : null,
      gateway_confirmation_url: sbp.link,
    })
    .select("*")
    .single()

  if (txErr) throw txErr
  return transaction
}


/**
 * The customer's still-open SBP transfer for this same send (same recipient, currencies and amount), shaped like a fresh result.
 * Reusing it keeps one QR instead of leaving an unpaid one behind.
 */
async function findOpenSbpTransfer(admin: SupabaseClient, userId: string, quote: Record<string, unknown>) {
  if (!quote.recipient_id) return null
  const { data: rows } = await admin
    .from("transactions")
    .select("*")
    .eq("user_id", userId)
    .eq("payment_provider", "bitbanker")
    .eq("status", "pending")
    .eq("recipient_id", quote.recipient_id as string)
    .eq("send_currency", quote.send_currency as string)
    .eq("receive_currency", quote.receive_currency as string)
    .gt("payment_expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(5)
  const tx = (rows as Record<string, unknown>[] | null)?.find((r) => Math.abs(Number(r.send_amount) - Number(quote.send_amount)) < 0.005 && r.gateway_payment_id)
  if (!tx) return null
  const { data: attempt } = await admin
    .from("bitbanker_payment_attempts")
    .select("sbp_payload, sbp_payable_amount")
    .eq("bitbanker_invoice_id", String(tx.gateway_payment_id))
    .maybeSingle()
  if (!attempt?.sbp_payload) return null
  const sbp = readSbpQrPayload(attempt.sbp_payload as Record<string, unknown>)
  return {
    transaction: { ...tx, gateway_confirmation_url: sbp.link },
    payment: {
      amount: roundMoney(Number(sbp.amount ?? attempt.sbp_payable_amount ?? tx.total_amount)),
      currency: "RUB",
      link: sbp.link,
      qrData: sbp.qrData,
      invoiceId: String(tx.gateway_payment_id),
    },
    reused: true,
  }
}
