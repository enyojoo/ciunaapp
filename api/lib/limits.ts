import { sendRange } from "@ciuna/shared"
import { createServerClient } from "@/lib/supabase"
import { MerchantError } from "@/lib/merchant/errors"
import { mskPeriodStarts } from "@/lib/bitbanker/sbp-limits"

/**
 * Ciuna's own send limits, by plan: 1 Standard, 2 Plus, 3 Max (the `level` column of send_limits). They are a business
 * cap, not a verification ladder, and sit under Bitbanker's SBP caps. Plans are not sold yet, so everyone is Standard.
 */
export const DEFAULT_PLAN = 1
export type LimitRow = { level: number; currency: string; monthly_amount: number; daily_amount: number | null; min_per_transfer: number | null; max_per_transfer: number | null }

/** The Moscow day and calendar month that `now` falls in, and when each one resets. */
export function limitWindows(now: Date = new Date()) {
  const { day, month } = mskPeriodStarts(now)
  const dayResetsAt = new Date(day.getTime() + 24 * 3600_000)
  // 32 days after a month starts is always inside the next one.
  const monthResetsAt = mskPeriodStarts(new Date(month.getTime() + 32 * 24 * 3600_000)).month
  return { day, dayResetsAt, month, monthResetsAt }
}

const n = (v: unknown) => (v == null ? null : Number(v))
export const normalizeLimit = (r: any): LimitRow => ({ level: Number(r.level), currency: String(r.currency), monthly_amount: Number(r.monthly_amount), daily_amount: n(r.daily_amount), min_per_transfer: n(r.min_per_transfer), max_per_transfer: n(r.max_per_transfer) })

/** Office's per-transfer limits, kept inside what the bank takes, so the app shows and applies one rule. */
export function withBankRange(limit: LimitRow): LimitRow {
  const r = sendRange(limit.currency, { min: limit.min_per_transfer, max: limit.max_per_transfer })
  return { ...limit, min_per_transfer: r.min, max_per_transfer: r.max }
}

const left = (cap: number, used: number) => Math.max(0, Math.round((cap - used) * 100) / 100)

/**
 * Whether a transfer fits. Returns null when it does, otherwise the reason and what is left. Only transfers sent in the
 * limit's own currency are compared; any other currency is not limited here.
 */
export function evaluateTransfer(limit: LimitRow | undefined, used: { month: number; day: number }, amount: number, currency: string) {
  if (!limit || limit.currency !== currency) return null
  if (limit.min_per_transfer != null && amount < limit.min_per_transfer) return { code: "BELOW_MIN_TRANSFER", min: limit.min_per_transfer, currency }
  if (limit.max_per_transfer != null && amount > limit.max_per_transfer) return { code: "ABOVE_MAX_TRANSFER", max: limit.max_per_transfer, currency }
  const monthLeft = left(limit.monthly_amount, used.month)
  if (amount > monthLeft) return { code: "LIMIT_EXCEEDED", remaining: monthLeft, currency }
  if (limit.daily_amount != null) {
    const dayLeft = left(limit.daily_amount, used.day)
    if (amount > dayLeft) return { code: "DAILY_LIMIT_EXCEEDED", remaining: dayLeft, currency }
  }
  return null
}

const db = () => createServerClient()
const tableMissing = (e: { code?: string; message?: string } | null) => Boolean(e && (e.code === "42P01" || e.code === "PGRST205" || /send_limits|send_usage/.test(String(e.message))))

async function usedSince(userId: string, currency: string, since: Date) {
  const { data, error } = await db().rpc("send_usage", { p_user: userId, p_currency: currency, p_since: since.toISOString() })
  if (error) throw new MerchantError("DATABASE_ERROR", 500)
  return Number(data) || 0
}

export async function loadLimitState(userId: string, now: Date = new Date()) {
  const level = DEFAULT_PLAN
  // select("*") so the API keeps working on a database that does not have daily_amount yet.
  const { data: rows, error } = await db().from("send_limits").select("*").eq("level", level)
  if (error) {
    if (tableMissing(error)) return { configured: false as const, level, levels: [], current: null }
    throw new MerchantError("DATABASE_ERROR", 500)
  }
  const row = (rows || []).map(normalizeLimit)[0]
  const limit = row && withBankRange(row)
  if (!limit) return { configured: false as const, level, levels: [], current: null }

  const w = limitWindows(now)
  const [usedMonth, usedDay] = await Promise.all([
    usedSince(userId, limit.currency, w.month),
    limit.daily_amount == null ? Promise.resolve(0) : usedSince(userId, limit.currency, w.day),
  ])
  const remaining = left(limit.monthly_amount, usedMonth)
  const daily =
    limit.daily_amount == null
      ? null
      : { amount: limit.daily_amount, used: usedDay, remaining: Math.min(remaining, left(limit.daily_amount, usedDay)), resetsAt: w.dayResetsAt.toISOString() }
  return { configured: true as const, level, levels: [limit], current: { ...limit, used: usedMonth, remaining, resetsAt: w.monthResetsAt.toISOString(), daily } }
}

/** Throws a 409 with the reason and what is left when a Send transfer does not fit the customer's plan. */
export async function assertWithinLimits(userId: string, amount: number, currency: string) {
  const { current, level } = await loadLimitState(userId)
  if (!current) return
  const miss = evaluateTransfer(current, { month: current.used, day: current.daily?.used ?? 0 }, amount, currency)
  if (!miss) return
  const resetsAt = miss.code === "DAILY_LIMIT_EXCEEDED" ? current.daily!.resetsAt : current.resetsAt
  throw new MerchantError(miss.code, 409, { ...miss, resetsAt, level })
}
