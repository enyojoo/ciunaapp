import { sendRange, type SendRange } from "../../packages/shared/src/money/send-amount-limits"

export type CurrentLimit = { currency: string; monthly_amount: number; min_per_transfer: number | null; max_per_transfer: number | null; used: number; remaining: number; resetsAt: string; daily?: { amount: number; used: number; remaining: number; resetsAt: string } | null }
export type LimitIssue = { errorCode: "BELOW_MIN_TRANSFER" | "ABOVE_MAX_TRANSFER" | "LIMIT_EXCEEDED" | "DAILY_LIMIT_EXCEEDED"; details: { currency: string; min?: number; max?: number; remaining?: number; resetsAt?: string } }

/** The smallest and largest transfer in this currency: what Office set, inside what the bank takes. */
export function limitRange(current: CurrentLimit | null | undefined, currency: string): SendRange {
  return sendRange(currency, current && current.currency === currency ? { min: current.min_per_transfer, max: current.max_per_transfer } : null)
}

/** The same rule the server applies, so the amount step can say so before the last tap. Only the limit's own currency is compared. */
export function checkAmount(current: CurrentLimit | null | undefined, currency: string, amount: number): LimitIssue | null {
  if (!currency || !Number.isFinite(amount) || amount <= 0) return null
  const own = current && current.currency === currency ? current : null
  const base = { currency, resetsAt: own?.resetsAt }
  const { min, max } = limitRange(current, currency)
  if (min != null && amount < min) return { errorCode: "BELOW_MIN_TRANSFER", details: { ...base, min } }
  if (max != null && amount > max) return { errorCode: "ABOVE_MAX_TRANSFER", details: { ...base, max } }
  if (!own) return null
  const remaining = Math.max(0, Math.round((own.monthly_amount - own.used) * 100) / 100)
  if (amount > remaining) return { errorCode: "LIMIT_EXCEEDED", details: { ...base, remaining } }
  const day = own.daily
  if (day && amount > day.remaining) return { errorCode: "DAILY_LIMIT_EXCEEDED", details: { ...base, remaining: day.remaining, resetsAt: day.resetsAt } }
  return null
}
