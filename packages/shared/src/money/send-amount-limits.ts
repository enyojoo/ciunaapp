/** The smallest RUB payment Bitbanker takes over SBP. Ciuna's own minimum is set in Office (see sendRange). */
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

/** What one transfer may be, in the send currency. Null means no limit on that side. */
export type SendRange = { min: number | null; max: number | null }

/** What the bank takes in one payment (RUB: one SBP QR). */
export function bankSendRange(code: string | null | undefined): SendRange {
  const c = String(code || "").trim().toUpperCase()
  return c === "RUB" ? { min: SBP_LIMITS.minQr, max: SBP_LIMITS.maxQr } : { min: null, max: null }
}

/**
 * The one rule for how much a transfer can be: the minimum and maximum set in Office, kept inside what the bank takes.
 * Without an Office limit on a side, the bank's applies. The app and the server both use this.
 */
export function sendRange(code: string | null | undefined, office?: Partial<SendRange> | null): SendRange {
  const bank = bankSendRange(code)
  const min = Math.max(office?.min ?? 0, bank.min ?? 0)
  const max = Math.min(office?.max ?? Infinity, bank.max ?? Infinity)
  return { min: min > 0 ? min : null, max: Number.isFinite(max) ? max : null }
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

/** The amount Send opens with, and returns to when the field is left empty: the smallest transfer allowed. */
export function defaultSendAmount(range: SendRange): string {
  return String(range.min ?? 10)
}

/** FX / "they get" line while typing: follows the digits; an empty field uses the smallest transfer. */
export function sendAmountForQuotePreview(raw: string, range: SendRange): number {
  const n = Number(sanitizeSendAmountInput(raw))
  return Number.isFinite(n) && n > 0 ? n : Number(defaultSendAmount(range))
}

/** The amount to ask the provider's fee for, or null when it is outside the limits and could not be sent. */
export function bitbankerQuotePreviewAmount(raw: string, range: SendRange): number | null {
  const n = sendAmountForQuotePreview(raw, range)
  if (range.min != null && n < range.min) return null
  if (range.max != null && n > range.max) return null
  return n
}

/** True when the send field has no amount yet (quote UI keeps the minimum preview). */
export function isSendAmountEditing(raw: string): boolean {
  const cleaned = sanitizeSendAmountInput(raw)
  return !cleaned || cleaned === "."
}
