/** Minimum send amount for RUB (Bitbanker SBP and product rule). */
export const MIN_RUB_SEND_AMOUNT = 1000

/**
 * What Bitbanker lets one customer do over SBP (their notice of the new SBP provider; earlier: go-live document "Лимиты по операциям"). Checked before a quote or an
 * invoice so the customer is told up front instead of failing at the bank. Amounts are the QR amount the customer pays.
 */
export const SBP_LIMITS = {
  /** One QR: minimum and maximum, RUB. */
  minQr: 1000,
  maxQr: 500000,
  /** Successful payments per day (resets 00:00 Moscow time), RUB. */
  dailyAmount: 500000,
  /** Successful payments in any rolling 7 days, RUB. */
  weeklyAmount: 900000,
  /** Successful QR payments per day. */
  dailyPaidCount: 5,
  /** QR codes created per day with any outcome (resets 00:00 UTC). */
  dailyCreated: 8,
  /** Unpaid QR codes in a row after which the bank's anti-fraud blocks the customer. It cannot be lifted or avoided once hit. */
  unpaidStreak: 4,
  /** Ciuna asks for a confirmation at this many unpaid in a row: the next one left unpaid would trigger the bank's block. */
  unpaidWarnAt: 3,
} as const

export function minSendAmountForCurrency(code: string | null | undefined): number | null {
  const c = String(code || "")
    .trim()
    .toUpperCase()
  if (c === "RUB") return MIN_RUB_SEND_AMOUNT
  return null
}

/** Per-transfer ceiling for send currency (RUB: one SBP QR). */
export function maxSendAmountForCurrency(code: string | null | undefined): number | null {
  const c = String(code || "")
    .trim()
    .toUpperCase()
  if (c === "RUB") return SBP_LIMITS.maxQr
  return null
}

export function sanitizeSendAmountInput(raw: string): string {
  const normalized = raw.replace(/,/g, ".")
  let out = ""
  let dot = false
  for (const ch of normalized) {
    if (ch >= "0" && ch <= "9") out += ch
    else if (ch === "." && !dot) {
      dot = true
      out += ch
    }
  }
  return out
}

/** Parses and cleans send amount input; snaps to max while typing (min is applied on blur). */
export function applySendAmountInput(raw: string, code: string | null | undefined): string {
  const cleaned = sanitizeSendAmountInput(raw)
  if (!cleaned || cleaned === ".") return cleaned
  const n = Number(cleaned)
  if (!Number.isFinite(n)) return cleaned
  const max = maxSendAmountForCurrency(code)
  if (max != null && n > max) return String(max)
  return cleaned
}

export function defaultSendAmountForCurrency(code: string | null | undefined): string {
  const min = minSendAmountForCurrency(code)
  return min != null ? String(min) : "10"
}

/** FX / “they get” line while typing — follows digits; empty field uses the currency minimum. */
export function sendAmountForQuotePreview(raw: string, code: string | null | undefined): number {
  const min = minSendAmountForCurrency(code)
  const fallback = min ?? 10
  const cleaned = sanitizeSendAmountInput(raw)
  if (!cleaned || cleaned === ".") return fallback
  const n = Number(cleaned)
  if (!Number.isFinite(n) || n <= 0) return fallback
  const max = maxSendAmountForCurrency(code)
  if (max != null && n > max) return max
  return n
}

/** Bitbanker fee preview runs only at or above the minimum; idle empty field uses the minimum. */
export function bitbankerQuotePreviewAmount(raw: string, code: string | null | undefined): number | null {
  const min = minSendAmountForCurrency(code)
  const fallback = min ?? 10
  const cleaned = sanitizeSendAmountInput(raw)
  if (!cleaned || cleaned === ".") return fallback
  const n = Number(cleaned)
  if (!Number.isFinite(n) || n <= 0) return fallback
  if (min != null && n < min) return null
  const max = maxSendAmountForCurrency(code)
  if (max != null && n > max) return max
  return n
}

/** True when the send field has no amount yet (quote UI keeps the minimum preview). */
export function isSendAmountEditing(raw: string, _code?: string | null | undefined): boolean {
  const cleaned = sanitizeSendAmountInput(raw)
  return !cleaned || cleaned === "."
}

export function clampSendAmountForCurrency(amount: number, code: string | null | undefined): number {
  if (!Number.isFinite(amount)) return amount
  let n = amount
  const min = minSendAmountForCurrency(code)
  const max = maxSendAmountForCurrency(code)
  if (min != null && n < min) n = min
  if (max != null && n > max) n = max
  return n
}
