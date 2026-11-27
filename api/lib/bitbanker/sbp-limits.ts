import type { SupabaseClient } from "@supabase/supabase-js"
import { SBP_LIMITS } from "@ciuna/shared"
import { SendQuoteError, SEND_QUOTE_ERROR_CODE } from "./send-quote-errors"

/** What a customer already used with Bitbanker SBP. Amounts are RUB paid (the QR amount). */
export type SbpUsage = {
  paidTodayAmount: number
  paidTodayCount: number
  paidMonthAmount: number
  createdToday: number
  /** Most recent QR codes in a row that ended unpaid (cancelled, failed or expired). */
  unpaidStreak: number
}

export const EMPTY_SBP_USAGE: SbpUsage = { paidTodayAmount: 0, paidTodayCount: 0, paidMonthAmount: 0, createdToday: 0, unpaidStreak: 0 }

const MSK_OFFSET_MS = 3 * 3600_000

/** Start of the current Moscow day and month as UTC instants (Moscow has no daylight saving). */
export function mskPeriodStarts(now: Date): { day: Date; month: Date } {
  const msk = new Date(now.getTime() + MSK_OFFSET_MS)
  const day = Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate()) - MSK_OFFSET_MS
  const month = Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), 1) - MSK_OFFSET_MS
  return { day: new Date(day), month: new Date(month) }
}

/**
 * Checks one QR amount against Bitbanker's per-customer SBP limits (see SBP_LIMITS). Returns the error to show, or null.
 * Limits are per phone or tax id on their side; Ciuna counts per account, which is the closest it can see.
 */
export function sbpLimitError(amount: number, usage: SbpUsage = EMPTY_SBP_USAGE): SendQuoteError | null {
  if (amount > SBP_LIMITS.maxQr) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_MAX_QR, `Amount is above the ${SBP_LIMITS.maxQr} RUB limit for one payment`)
  }
  if (usage.unpaidStreak >= SBP_LIMITS.unpaidStreak) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_UNPAID_BLOCK, "Too many unpaid payment requests in a row")
  }
  if (usage.paidTodayCount >= SBP_LIMITS.dailyPaidCount || usage.createdToday >= SBP_LIMITS.dailyCreated || usage.paidTodayAmount + amount > SBP_LIMITS.dailyAmount) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_DAILY_LIMIT, "Daily payment limit reached")
  }
  if (usage.paidMonthAmount + amount > SBP_LIMITS.monthlyAmount) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_MONTHLY_LIMIT, "Monthly payment limit reached")
  }
  return null
}

const PAID = new Set(["processing", "completed", "deposited", "refunded"])
const UNPAID = new Set(["cancelled", "failed"])

/** Reads this account's SBP usage from its Bitbanker transfers. Never throws: a failed read means no extra limit is applied. */
export async function loadSbpUsage(admin: SupabaseClient, userId: string, now = new Date()): Promise<SbpUsage> {
  try {
    const { day, month } = mskPeriodStarts(now)
    const utcDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    const { data: txs, error } = await admin
      .from("transactions")
      .select("status, total_amount, created_at")
      .eq("user_id", userId)
      .eq("payment_provider", "bitbanker")
      .gte("created_at", new Date(Math.min(month.getTime(), utcDay.getTime())).toISOString())
      .order("created_at", { ascending: false })
      .limit(500)
    if (error || !txs) return EMPTY_SBP_USAGE
    let paidTodayAmount = 0, paidTodayCount = 0, paidMonthAmount = 0, createdToday = 0
    for (const t of txs as { status: string; total_amount: number | string; created_at: string }[]) {
      const at = new Date(t.created_at).getTime()
      const amount = Number(t.total_amount) || 0
      if (at >= utcDay.getTime()) createdToday++
      if (PAID.has(t.status)) {
        if (at >= month.getTime()) paidMonthAmount += amount
        if (at >= day.getTime()) { paidTodayAmount += amount; paidTodayCount++ }
      }
    }
    // Streak: newest first, stop at the first QR that is paid or still waiting for payment.
    const { data: recent } = await admin
      .from("transactions")
      .select("status")
      .eq("user_id", userId)
      .eq("payment_provider", "bitbanker")
      .order("created_at", { ascending: false })
      .limit(SBP_LIMITS.unpaidStreak + 2)
    let unpaidStreak = 0
    for (const t of (recent || []) as { status: string }[]) {
      if (UNPAID.has(t.status)) unpaidStreak++
      else break
    }
    return { paidTodayAmount, paidTodayCount, paidMonthAmount, createdToday, unpaidStreak }
  } catch {
    return EMPTY_SBP_USAGE
  }
}

/** Throws the limit error when this amount cannot be paid right now. */
export async function assertWithinSbpLimits(admin: SupabaseClient, userId: string, amount: number): Promise<void> {
  const usage = await loadSbpUsage(admin, userId)
  const err = sbpLimitError(amount, usage)
  if (err) throw err
}
