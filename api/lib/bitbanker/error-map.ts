import { SEND_QUOTE_ERROR_CODE, type SendQuoteErrorCode } from "@ciuna/shared"
import { BitbankerApiError } from "./client"

/**
 * Turns a Bitbanker failure into one of Ciuna's own codes, so the customer never reads provider text. Verification problems
 * (client missing, KYC not passed, SBP switched off for the client, passport already used) ask for verification; everything
 * else (maintenance, liquidity, rate limit, 5xx, unknown) is "temporarily unavailable". The raw detail goes to the log only.
 */
function bitbankerBodyCode(e: BitbankerApiError): string {
  const body = e.body
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const code = (body as Record<string, unknown>).code
    if (typeof code === "string") return code.trim()
  }
  return ""
}

export function bitbankerErrorCode(e: unknown): SendQuoteErrorCode {
  const message = e instanceof Error ? e.message : String(e ?? "")
  if (e instanceof BitbankerApiError) {
    const code = bitbankerBodyCode(e)
    if (
      code === "PartnerClientDoesNotExist" ||
      code === "NeedCompleteKYC" ||
      code === "PartnerClientRequiredForSbpInvoice" ||
      code === "PassportAlreadyUsed" ||
      code === "PhoneNumberFailed" ||
      code === "PassportFailed" ||
      code === "SecurityFailed" ||
      code === "InnFailed"
    ) {
      return SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED
    }
  }
  let body = ""
  if (e instanceof BitbankerApiError) {
    try {
      body = typeof e.body === "string" ? e.body : JSON.stringify(e.body ?? "")
    } catch {
      body = ""
    }
  }
  const text = `${message} ${body}`.toLowerCase()
  if (/needcompletekyc|partnerclientdoesnotexist|partnerclientrequiredforsbpinvoice|passportalreadyused|phonenumberfailed|passportfailed|securityfailed|innfailed|requires a verified partner client/.test(text)) {
    return SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED
  }
  return SEND_QUOTE_ERROR_CODE.SBP_UNAVAILABLE
}
