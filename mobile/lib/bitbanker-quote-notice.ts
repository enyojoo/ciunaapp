import { i18nKeyForSendQuoteErrorCode, i18nKeyForSendQuoteErrorMessage } from "@ciuna/shared"

/** User-facing quote preview notice — never raw fetch / stack messages. */
export type SendQuotePreviewNotice = {
  kind: "info" | "warning"
  /** i18n key under app namespace */
  messageKey: string
  messageParams?: Record<string, string | number>
  /** Why the fee is late, once known: the request never got through, or the service has been failing for a while. */
  cause?: "offline" | "down"
}

/** No fee yet. The app keeps asking by itself, so this is a wait and not an error. */
export const QUOTE_FEES_UNAVAILABLE = "send.mobile.quoteFeesUnavailable"

const RAW_NETWORK = /fetch failed|network request failed|failed to fetch|load failed/i

export function isRawNetworkError(message: string): boolean {
  return RAW_NETWORK.test(message.trim())
}

/**
 * Turn API / preview failures into copy the amount step can show inline.
 */
export function noticeForQuotePreviewFailure(
  status: number,
  apiError?: string | null,
  errorCode?: string | null,
): SendQuotePreviewNotice {
  const fromCode = i18nKeyForSendQuoteErrorCode(errorCode)
  if (fromCode) {
    return {
      kind: fromCode.includes("BelowMin") || fromCode.includes("MinContribution") ? "warning" : "info",
      messageKey: fromCode,
    }
  }

  const err = String(apiError || "").trim()
  const fromMessage = i18nKeyForSendQuoteErrorMessage(err)
  if (fromMessage) {
    return {
      kind: fromMessage.includes("BelowMin") || fromMessage.includes("MinContribution") ? "warning" : "info",
      messageKey: fromMessage,
    }
  }

  const lower = err.toLowerCase()
  if (status === 403 || lower.includes("verification")) {
    return { kind: "warning", messageKey: "send.mobile.verifyRequired" }
  }
  if (lower.includes("bitbanker is not configured") || status === 503) {
    return { kind: "info", messageKey: QUOTE_FEES_UNAVAILABLE }
  }
  return { kind: "info", messageKey: QUOTE_FEES_UNAVAILABLE }
}

export function noticeForQuotePreviewNetworkFailure(): SendQuotePreviewNotice {
  return { kind: "info", messageKey: QUOTE_FEES_UNAVAILABLE, cause: "offline" }
}
