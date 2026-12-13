/** Stable API error codes for Bitbanker send quotes (firm + preview). */
export const SEND_QUOTE_ERROR_CODE = {
  DESK_RATE_NOT_CONFIGURED: "desk_rate_not_configured",
  MIN_CONTRIBUTION: "min_contribution",
  MIN_SEND_AMOUNT: "min_send_amount",
  RATE_UNAVAILABLE: "rate_unavailable",
  PREDICTION_UNAVAILABLE: "prediction_unavailable",
  SBP_MAX_QR: "sbp_max_qr",
  SBP_DAILY_LIMIT: "sbp_daily_limit",
  SBP_WEEKLY_LIMIT: "sbp_weekly_limit",
  /** The next unpaid QR would trigger the bank's block: the app asks the customer to confirm paying now. */
  SBP_LAST_CHANCE: "sbp_last_chance",
  SBP_UNPAID_BLOCK: "sbp_unpaid_block",
  SBP_VERIFY_REQUIRED: "sbp_verify_required",
  SBP_UNAVAILABLE: "sbp_unavailable",
} as const

export type SendQuoteErrorCode = (typeof SEND_QUOTE_ERROR_CODE)[keyof typeof SEND_QUOTE_ERROR_CODE]

const CODE_TO_I18N: Record<SendQuoteErrorCode, string> = {
  [SEND_QUOTE_ERROR_CODE.DESK_RATE_NOT_CONFIGURED]: "send.quoteDeskRateNotConfigured",
  [SEND_QUOTE_ERROR_CODE.MIN_CONTRIBUTION]: "send.quoteMinContribution",
  [SEND_QUOTE_ERROR_CODE.MIN_SEND_AMOUNT]: "send.mobile.quoteBelowMinRub",
  [SEND_QUOTE_ERROR_CODE.RATE_UNAVAILABLE]: "send.rateUnavailable",
  [SEND_QUOTE_ERROR_CODE.PREDICTION_UNAVAILABLE]: "send.mobile.quoteFeesUnavailable",
  [SEND_QUOTE_ERROR_CODE.SBP_MAX_QR]: "send.quoteSbpMaxQr",
  [SEND_QUOTE_ERROR_CODE.SBP_DAILY_LIMIT]: "send.quoteSbpDailyLimit",
  [SEND_QUOTE_ERROR_CODE.SBP_WEEKLY_LIMIT]: "send.quoteSbpWeeklyLimit",
  [SEND_QUOTE_ERROR_CODE.SBP_LAST_CHANCE]: "send.quoteSbpLastChance",
  [SEND_QUOTE_ERROR_CODE.SBP_UNPAID_BLOCK]: "send.quoteSbpUnpaidBlock",
  [SEND_QUOTE_ERROR_CODE.SBP_VERIFY_REQUIRED]: "send.mobile.verifyRequired",
  [SEND_QUOTE_ERROR_CODE.SBP_UNAVAILABLE]: "send.quoteSbpUnavailable",
}

export function i18nKeyForSendQuoteErrorCode(code: string | undefined | null): string | null {
  if (!code) return null
  return CODE_TO_I18N[code as SendQuoteErrorCode] ?? null
}

export function i18nKeyForSendQuoteErrorMessage(message: string): string | null {
  const lower = message.trim().toLowerCase()
  if (
    lower.includes("corridor usdt desk rate") ||
    (lower.includes("usd to ") && lower.includes("exchange rate is not configured"))
  ) {
    return CODE_TO_I18N[SEND_QUOTE_ERROR_CODE.DESK_RATE_NOT_CONFIGURED]
  }
  if (lower.includes("minimum contribution")) {
    return CODE_TO_I18N[SEND_QUOTE_ERROR_CODE.MIN_CONTRIBUTION]
  }
  if (lower.includes("minimum send amount")) {
    return CODE_TO_I18N[SEND_QUOTE_ERROR_CODE.MIN_SEND_AMOUNT]
  }
  if (lower.includes("exchange rate not available") || lower.includes("invalid exchange rate")) {
    return CODE_TO_I18N[SEND_QUOTE_ERROR_CODE.RATE_UNAVAILABLE]
  }
  if (lower.includes("prediction unavailable")) {
    return CODE_TO_I18N[SEND_QUOTE_ERROR_CODE.PREDICTION_UNAVAILABLE]
  }
  return null
}
