import { SEND_QUOTE_ERROR_CODE, type SendQuoteErrorCode } from "@ciuna/shared"
import { BitbankerApiError } from "./client"

/**
 * Turns a Bitbanker failure into one of Ciuna's own codes, so the customer never reads provider text. Verification problems
 * (client missing, KYC not passed, SBP switched off for the client, passport already used) ask for verification; everything
 * else (maintenance, liquidity, rate limit, 5xx, unknown) is "temporarily unavailable". The raw detail goes to the log only.
 */
export function bitbankerErrorCode(e: unknown): SendQuoteErrorCode {
  const message = e instanceof Error ? e.message : String(e ?? "")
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
