import type { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"
import { staffNames } from "@/lib/office/staff"

type DB = ReturnType<typeof createServerClient>
export interface PayoutHold { reason: string; held_at: string; held_by: string | null; release_note: string | null; released_at: string | null; released_by: string | null }

/**
 * The latest hold of each payout (open or released), keyed by payout id. `available` is false until
 * office-screens.sql has run.
 */
export async function payoutHolds(db: DB, ids: string[]): Promise<{ available: boolean; holds: Record<string, PayoutHold> }> {
  const q = db.from("office_payout_holds").select("payout_id,reason,held_by,held_at,release_note,released_by,released_at").order("held_at", { ascending: true })
  const { data, error } = ids.length ? await q.in("payout_id", ids) : await q.limit(1)
  if (error && isMissingSchemaError(error)) return { available: false, holds: {} }
  check(error)
  const rows = ids.length ? data || [] : []
  const names = await staffNames(db, rows.flatMap((r: any) => [r.held_by, r.released_by]))
  return {
    available: true,
    holds: Object.fromEntries(rows.map((r: any) => [r.payout_id, { reason: r.reason, held_at: r.held_at, held_by: names[r.held_by] ?? null, release_note: r.release_note, released_at: r.released_at, released_by: r.released_by ? names[r.released_by] ?? null : null }])),
  }
}
