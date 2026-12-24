import type { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"
import { staffNames } from "@/lib/office/staff"

type DB = ReturnType<typeof createServerClient>
export interface TransferHold { transaction_id: string; reason: string; held_at: string; held_by: string | null; release_note: string | null; released_at: string | null; released_by: string | null }

const COLUMNS = "transaction_id,reason,held_by,held_at,release_note,released_by,released_at"

/** True when the transfer has an open hold. False before office-screens.sql has run. */
export async function openTransferHold(db: DB, transactionId: string): Promise<boolean> {
  const { data, error } = await db.from("office_transfer_holds").select("transaction_id").eq("transaction_id", transactionId).is("released_at", null).limit(1)
  if (error && isMissingSchemaError(error)) return false
  check(error)
  return !!data?.length
}

/** Every open hold, or one transfer's whole history (newest first). `available` is false until office-screens.sql has run. */
export async function transferHolds(db: DB, transactionId?: string): Promise<{ available: boolean; holds: TransferHold[] }> {
  const q = db.from("office_transfer_holds").select(COLUMNS).order("held_at", { ascending: false })
  const { data, error } = await (transactionId ? q.eq("transaction_id", transactionId) : q.is("released_at", null).limit(500))
  if (error && isMissingSchemaError(error)) return { available: false, holds: [] }
  check(error)
  const rows = (data || []) as TransferHold[]
  const names = await staffNames(db, rows.flatMap((r) => [r.held_by, r.released_by]))
  return { available: true, holds: rows.map((r) => ({ ...r, held_by: names[r.held_by ?? ""] ?? null, released_by: r.released_by ? names[r.released_by] ?? null : null })) }
}
