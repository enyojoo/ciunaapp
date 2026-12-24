import type { createServerClient } from "@/lib/supabase"

type DB = ReturnType<typeof createServerClient>
const PAGE = 1000
const MAX_ROWS = 10_000

/** Orders that were paid, including ones refunded since. */
const PAID = ["paid", "refund_pending", "refunded"]

async function orderCounts(db: DB, ids: string[], since: string): Promise<Map<string, number> | null> {
  const counts = new Map<string, number>()
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await db.from("marketplace_orders").select("merchant_id").in("merchant_id", ids).in("payment_state", PAID).gte("created_at", since).order("created_at").range(from, from + PAGE - 1)
    if (error) return null
    for (const r of (data || []) as any[]) counts.set(r.merchant_id, (counts.get(r.merchant_id) || 0) + 1)
    if (!data || data.length < PAGE) return counts
  }
  return null
}

/**
 * Adds `lines` (what they sell), `cities` (where they serve) and `orders_30d` to merchant rows. A figure that cannot be
 * read is null, never a made-up zero.
 */
export async function withListFacts<T extends { id: string; type: string }>(db: DB, rows: T[], now = Date.now()) {
  if (!rows.length) return [] as Array<T & { lines: string[]; cities: string[] | null; orders_30d: number | null }>
  const ids = rows.map((r) => r.id)
  const [vendors, cities, orders] = await Promise.all([
    db.from("hub_vendors").select("merchant_id,service_line_slug").in("merchant_id", ids),
    db.from("merchants").select("id,service_cities").in("id", ids),
    orderCounts(db, ids, new Date(now - 30 * 86_400_000).toISOString()),
  ])
  const lines = new Map<string, Set<string>>()
  for (const v of (vendors.data || []) as any[]) lines.set(v.merchant_id, (lines.get(v.merchant_id) || new Set()).add(v.service_line_slug))
  const served = new Map<string, string[]>(((cities.data || []) as any[]).map((c) => [c.id, c.service_cities || []]))
  return rows.map((r) => ({
    ...r,
    lines: r.type === "expert" ? ["experts"] : Array.from(lines.get(r.id) || []).sort(),
    cities: cities.error ? null : served.get(r.id) || [],
    orders_30d: orders ? orders.get(r.id) || 0 : null,
  }))
}
