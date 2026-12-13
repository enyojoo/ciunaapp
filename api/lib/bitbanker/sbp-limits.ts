import type { SupabaseClient } from "@supabase/supabase-js"
import { SBP_LIMITS } from "@ciuna/shared"
import { SendQuoteError, SEND_QUOTE_ERROR_CODE } from "./send-quote-errors"

/** What a customer already used with Bitbanker SBP. Amounts are RUB paid (the QR amount). */
export type SbpUsage = {
  paidTodayAmount: number
  paidTodayCount: number
  /** Paid in the rolling last 7 days. */
  paidWeekAmount: number
  createdToday: number
  /** Most recent QR codes in a row that ended unpaid (cancelled, failed, or still pending after their payment window). */
  unpaidStreak: number
}

export const EMPTY_SBP_USAGE: SbpUsage = { paidTodayAmount: 0, paidTodayCount: 0, paidWeekAmount: 0, createdToday: 0, unpaidStreak: 0 }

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
export function sbpLimitError(amount: number, usage: SbpUsage = EMPTY_SBP_USAGE, opts: { acknowledgeLastChance?: boolean } = {}): SendQuoteError | null {
  if (amount > SBP_LIMITS.maxQr) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_MAX_QR, `Amount is above the ${SBP_LIMITS.maxQr} RUB limit for one payment`)
  }
  if (usage.unpaidStreak >= SBP_LIMITS.unpaidStreak) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_UNPAID_BLOCK, "Too many unpaid payment requests in a row")
  }
  // The next unpaid QR would make the bank block this customer: ask once, and let them through only after they confirm.
  if (usage.unpaidStreak >= SBP_LIMITS.unpaidWarnAt && !opts.acknowledgeLastChance) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_LAST_CHANCE, "The next unpaid payment request pauses SBP")
  }
  if (usage.paidTodayCount >= SBP_LIMITS.dailyPaidCount || usage.createdToday >= SBP_LIMITS.dailyCreated || usage.paidTodayAmount + amount > SBP_LIMITS.dailyAmount) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_DAILY_LIMIT, "Daily payment limit reached")
  }
  if (usage.paidWeekAmount + amount > SBP_LIMITS.weeklyAmount) {
    return new SendQuoteError(SEND_QUOTE_ERROR_CODE.SBP_WEEKLY_LIMIT, "Payment limit for the last 7 days reached")
  }
  return null
}

const PAID = new Set(["processing", "completed", "deposited", "refunded"])
const UNPAID = new Set(["cancelled", "failed"])

/**
 * Every Ciuna account that shares this account's phone (last ten digits). Bitbanker counts its limits per phone, so two accounts
 * on one phone share one allowance. Falls back to the account alone when the phone is unknown or `users.phone_digits` is not
 * there yet (file 24).
 */
export async function accountsSharingPhone(admin: SupabaseClient, userId: string): Promise<string[]> {
  try {
    const { data: me, error } = await admin.from("users").select("phone_digits").eq("id", userId).maybeSingle()
    const digits = String((me as { phone_digits?: string | null } | null)?.phone_digits ?? "")
    if (error || digits.length !== 10) return [userId]
    const { data: siblings, error: sibError } = await admin.from("users").select("id").eq("phone_digits", digits).limit(50)
    if (sibError || !siblings?.length) return [userId]
    return Array.from(new Set([userId, ...(siblings as { id: string }[]).map((r) => r.id)]))
  } catch {
    return [userId]
  }
}

/** Reads the SBP usage of this account and every account on the same phone. Never throws: a failed read means no extra limit is applied. */
export async function loadSbpUsage(admin: SupabaseClient, userId: string, now = new Date()): Promise<SbpUsage> {
  try {
    const { day } = mskPeriodStarts(now)
    const weekStart = new Date(now.getTime() - 7 * 24 * 3600_000)
    const utcDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    const ids = await accountsSharingPhone(admin, userId)
    const { data: txs, error } = await admin
      .from("transactions")
      .select("status, total_amount, created_at")
      .in("user_id", ids)
      .eq("payment_provider", "bitbanker")
      .gte("created_at", new Date(Math.min(weekStart.getTime(), utcDay.getTime())).toISOString())
      .order("created_at", { ascending: false })
      .limit(500)
    if (error || !txs) return EMPTY_SBP_USAGE
    let paidTodayAmount = 0, paidTodayCount = 0, paidWeekAmount = 0, createdToday = 0
    for (const t of txs as { status: string; total_amount: number | string; created_at: string }[]) {
      const at = new Date(t.created_at).getTime()
      const amount = Number(t.total_amount) || 0
      if (at >= utcDay.getTime()) createdToday++
      if (PAID.has(t.status)) {
        if (at >= weekStart.getTime()) paidWeekAmount += amount
        if (at >= day.getTime()) { paidTodayAmount += amount; paidTodayCount++ }
      }
    }
    // Streak: newest first, stop at the first QR that is paid or still waiting for payment.
    const { data: recent } = await admin
      .from("transactions")
      .select("status, payment_expires_at")
      .in("user_id", ids)
      .eq("payment_provider", "bitbanker")
      .order("created_at", { ascending: false })
      .limit(SBP_LIMITS.unpaidStreak + 2)
    let unpaidStreak = 0
    for (const t of (recent || []) as { status: string; payment_expires_at?: string | null }[]) {
      // A QR still waiting after its payment window is unpaid for the bank, even though nothing marked it cancelled.
      const lapsed = t.status === "pending" && t.payment_expires_at != null && new Date(t.payment_expires_at).getTime() < now.getTime()
      if (UNPAID.has(t.status) || lapsed) unpaidStreak++
      else break
    }
    return { paidTodayAmount, paidTodayCount, paidWeekAmount, createdToday, unpaidStreak }
  } catch {
    return EMPTY_SBP_USAGE
  }
}

/** Throws the limit error when this amount cannot be paid right now. */
export async function assertWithinSbpLimits(admin: SupabaseClient, userId: string, amount: number, opts: { acknowledgeLastChance?: boolean } = {}): Promise<void> {
  const usage = await loadSbpUsage(admin, userId)
  const err = sbpLimitError(amount, usage, opts)
  if (err) throw err
}
