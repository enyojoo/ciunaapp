/** Minimum send amount for RUB (Bitbanker SBP and product rule). */
export const MIN_RUB_SEND_AMOUNT = 1000

/**
 * What Bitbanker lets one customer do over SBP (their go-live document, "Лимиты по операциям"). Checked before a quote or an
 * invoice so the customer is told up front instead of failing at the bank. Amounts are the QR amount the customer pays.
 */
export const SBP_LIMITS = {
  /** One QR: minimum and maximum, RUB. */
  minQr: 1000,
  maxQr: 50000,
  /** Successful payments per day (resets 00:00 Moscow time) and per month (resets on the 1st), RUB. */
  dailyAmount: 100000,
  monthlyAmount: 600000,
  /** Successful payments per day. */
  dailyPaidCount: 2,
  /** QR codes created per day with any outcome (resets 00:00 UTC). */
  dailyCreated: 4,
  /** Unpaid QR codes in a row before Bitbanker blocks the customer (their FAQ says 3, the table says 5: use the lower). */
  unpaidStreak: 3,
} as const

export function minSendAmountForCurrency(code: string | null | undefined): number | null {
  const c = String(code || "")
    .trim()
    .toUpperCase()
  if (c === "RUB") return MIN_RUB_SEND_AMOUNT
  return null
}

export function defaultSendAmountForCurrency(code: string | null | undefined): string {
  const min = minSendAmountForCurrency(code)
  return min != null ? String(min) : "10"
}

export function clampSendAmountForCurrency(amount: number, code: string | null | undefined): number {
  const min = minSendAmountForCurrency(code)
  if (min == null || !Number.isFinite(amount)) return amount
  return amount < min ? min : amount
}
