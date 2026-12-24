import type { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { limitWindows } from "@/lib/limits"

type DB = ReturnType<typeof createServerClient>
const PAGE = 1000
const MAX_ROWS = 50_000
/** Within this share of the monthly limit counts as near it. */
export const NEAR = 0.8

export interface Effect {
  currency: string
  /** Customers who sent in this currency this calendar month (Moscow time). */
  senders: number
  /** Of those, how many have used 80% or more of the current monthly limit. */
  nearCurrent: number | null
  /** How many have already sent more this month than the proposed monthly limit. */
  overProposed: number | null
}

/** Counts from each sender's total this month. */
export function summarise(totals: number[], currency: string, current: number | null, proposed: number | null): Effect {
  return {
    currency,
    senders: totals.length,
    nearCurrent: current == null ? null : totals.filter((v) => v >= current * NEAR).length,
    overProposed: proposed == null ? null : totals.filter((v) => v > proposed).length,
  }
}

/** Counted the way `send_usage` counts. Null when there are more transfers this month than can be read here. */
export async function monthTotals(db: DB, currency: string, now = new Date()): Promise<number[] | null> {
  const since = limitWindows(now).month.toISOString()
  const totals = new Map<string, number>()
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await db.from("transactions").select("user_id,send_amount,status").eq("transaction_source", "send").eq("send_currency", currency).gte("created_at", since).order("created_at").range(from, from + PAGE - 1)
    check(error)
    for (const r of (data || []) as any[]) {
      if (["failed", "cancelled", "rejected", "refunded"].includes(r.status ?? "pending")) continue
      totals.set(r.user_id, (totals.get(r.user_id) || 0) + (Number(r.send_amount) || 0))
    }
    if (!data || data.length < PAGE) return Array.from(totals.values())
  }
  return null
}
