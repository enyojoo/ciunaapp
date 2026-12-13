import { limitOrResponse, LIMITS } from "@/lib/rate-limit"
import { NextRequest, NextResponse } from "next/server"
import { assertWithinLimits } from "@/lib/limits"
import { MerchantError } from "@/lib/merchant/errors"
import { createServerClient } from "@/lib/supabase"
import { requireUser, withErrorHandling, createErrorResponse } from "@/lib/auth-utils"
import { requireBitbankerEligible } from "@/lib/bitbanker/eligibility-service"
import { BitbankerApiError, formatBitbankerApiError } from "@/lib/bitbanker/client"
import { acceptSendQuoteAndCreateInvoice } from "@/lib/bitbanker/send-transfer-service"
import { SendQuoteError } from "@/lib/bitbanker/send-quote-errors"
import { bitbankerErrorCode } from "@/lib/bitbanker/error-map"
import { reportError } from "@/lib/error-report"
import { SEND_QUOTE_ERROR_CODE } from "@ciuna/shared"
import { MaintenanceError, assertMoneyMovementsOpen } from "@/lib/maintenance-guard"

export const POST = withErrorHandling(async (request: NextRequest) => {
  try {
    await assertMoneyMovementsOpen()
  } catch (e) {
    if (e instanceof MaintenanceError) {
      return NextResponse.json({ error: "MAINTENANCE", errorCode: "MAINTENANCE" }, { status: 503, headers: { "Retry-After": "120" } })
    }
    throw e
  }
  const limited = await limitOrResponse(request, "checkout", LIMITS.checkout)
  if (limited) return limited
  const user = await requireUser(request)
  const admin = createServerClient()

  try {
    await requireBitbankerEligible(admin, user.id)
  } catch (e: unknown) {
    const err = e as Error & { status?: number; code?: string }
    const message = err.message || "Verification required"
    const code = err.code === "bitbanker_not_verified" ? "sbp_verify_required" : undefined
    return createErrorResponse(message, err.status ?? 403, code)
  }

  const body = await request.json()
  const quoteId = String(body.quoteId || "").trim()
  const idempotencyKey = String(body.idempotencyKey || body.idempotency_key || "").trim()
  if (!quoteId || !idempotencyKey) {
    return createErrorResponse("quoteId and idempotencyKey are required", 400)
  }

  // Limits for the customer's verification level. A retry of an already accepted quote is not counted twice.
  const { data: quote } = await admin.from("send_quotes").select("send_amount,send_currency,status").eq("id", quoteId).eq("user_id", user.id).maybeSingle()
  if (quote && (quote as { status: string }).status === "open") {
    try {
      await assertWithinLimits(user.id, Number((quote as any).send_amount), String((quote as any).send_currency))
    } catch (e) {
      if (e instanceof MerchantError) return NextResponse.json({ error: e.code, errorCode: e.code, details: e.details }, { status: e.status })
      throw e
    }
  }

  try {
    const result = await acceptSendQuoteAndCreateInvoice(admin, {
      userId: user.id,
      quoteId,
      idempotencyKey,
      acknowledgeLastChance: body.acknowledgeLastChance === true,
    })
    return NextResponse.json({
      transaction: result.transaction,
      payment: result.payment,
      reused: result.reused,
    })
  } catch (e: unknown) {
    if (e instanceof SendQuoteError) return createErrorResponse(e.message, 400, e.code)
    // Ciuna's own failures (quote expired, amount changed) keep their message so the app can start the quote again.
    const verifyBlocked = e instanceof Error && /requires a verified partner client/i.test(e.message)
    if (!(e instanceof BitbankerApiError) && !verifyBlocked) return createErrorResponse(formatBitbankerApiError(e), 400)
    // The provider's wording stays in the log; the customer gets a code the app translates.
    void reportError({ source: "api", message: formatBitbankerApiError(e), route: "send/transfers" })
    const code = bitbankerErrorCode(e)
    if (code === SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED) return createErrorResponse("Verification required", 403, code)
    return createErrorResponse("Payment is temporarily unavailable", 503, code)
  }
})
