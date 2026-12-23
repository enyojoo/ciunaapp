/**
 * Only approved listings (Food and Mart products, expert services) are shown to or bought by customers.
 *
 * Three states, so the API can be deployed before the SQL is run:
 *  - "off": the review_status columns do not exist (seller-portal-all.sql not run). Nothing is filtered.
 *  - "rejected_only": the columns exist but listing-review-gate.sql has not run. Rejected listings are hidden; "pending"
 *    ones stay visible, because listings that are live today must not vanish before the backfill.
 *  - "strict": the backfill has run (marker row in marketplace_settings). Only "approved" listings pass.
 */
import { isMissingSchemaError } from "@/lib/safe-select"

export type ReviewMode = "off" | "rejected_only" | "strict"
export type ReviewTable = "hub_products" | "expert_services"

export const REVIEW_GATE_KEY = "listing_review_gate"
const STRICT_TTL_MS = 10 * 60_000
const LOOSE_TTL_MS = 60_000

let cached: { mode: ReviewMode; until: number } | null = null

/** Test hook. */
export function resetListingGateCache() {
  cached = null
}

export async function listingReviewMode(db: any, now = Date.now()): Promise<ReviewMode> {
  if (cached && cached.until > now) return cached.mode
  const { data, error } = await db.from("marketplace_settings").select("value").eq("key", REVIEW_GATE_KEY).maybeSingle()
  if (error) {
    if (isMissingSchemaError(error)) {
      cached = { mode: "off", until: now + LOOSE_TTL_MS }
      return "off"
    }
    // A passing database fault: keep what we last knew, and do not remember the guess.
    console.error("listing review mode", error.message)
    return cached?.mode ?? "rejected_only"
  }
  const mode: ReviewMode = data ? "strict" : "rejected_only"
  cached = { mode, until: now + (data ? STRICT_TTL_MS : LOOSE_TTL_MS) }
  return mode
}

export function statusPasses(reviewStatus: string | null | undefined, mode: ReviewMode): boolean {
  if (mode === "off") return true
  if (reviewStatus === "rejected") return false
  return mode === "strict" ? reviewStatus === "approved" : true
}

/** Keeps the rows customers may see. Rows selected without `review_status` have it looked up. */
export async function visibleListings<T extends object>(db: any, table: ReviewTable, rows: T[]): Promise<T[]> {
  if (!rows.length) return rows
  const mode = await listingReviewMode(db)
  if (mode === "off") return rows
  const unknown = rows.filter((r) => !("review_status" in r)).map((r) => String((r as { id?: unknown }).id))
  const found = new Map<string, string>()
  for (let i = 0; i < unknown.length; i += 100) {
    const { data, error } = await db.from(table).select("id,review_status").in("id", unknown.slice(i, i + 100))
    if (error) {
      if (isMissingSchemaError(error)) return rows
      throw new Error(`listing review lookup failed: ${error.message}`)
    }
    for (const r of (data || []) as { id: string; review_status: string }[]) found.set(String(r.id), r.review_status)
  }
  return rows.filter((r) => statusPasses("review_status" in r ? (r as any).review_status : found.get(String((r as any).id)), mode))
}

export async function isListingVisible(db: any, table: ReviewTable, row: object | null | undefined): Promise<boolean> {
  return Boolean(row) && (await visibleListings(db, table, [row as object])).length === 1
}
