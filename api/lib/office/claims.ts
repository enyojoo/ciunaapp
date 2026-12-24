import type { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"
import { staffNames } from "@/lib/office/staff"

type DB = ReturnType<typeof createServerClient>
export interface Claim { id: string; name: string | null; email: null; claimed_at: string; mine: boolean }

/** Claims on the given records, keyed by record id. `available` is false until office-screens.sql has run. */
export async function loadClaims(db: DB, entityType: "kyc", ids: string[], adminId: string): Promise<{ available: boolean; claims: Record<string, Claim> }> {
  const unique = Array.from(new Set(ids))
  const q = db.from("office_claims").select("entity_id,admin_id,claimed_at").eq("entity_type", entityType)
  const { data, error } = unique.length ? await q.in("entity_id", unique) : await q.limit(1)
  if (error && isMissingSchemaError(error)) return { available: false, claims: {} }
  check(error)
  const rows = unique.length ? data || [] : []
  const names = await staffNames(db, rows.map((r: any) => r.admin_id))
  return {
    available: true,
    claims: Object.fromEntries(rows.map((r: any) => [r.entity_id, { id: r.admin_id, name: names[r.admin_id] ?? null, email: null, claimed_at: r.claimed_at, mine: r.admin_id === adminId }])),
  }
}

/** The admin holding this record, or null. Null too while the table is missing. */
export async function claimHolder(db: DB, entityType: "kyc", id: string): Promise<string | null> {
  const { data, error } = await db.from("office_claims").select("admin_id").eq("entity_type", entityType).eq("entity_id", id).maybeSingle()
  if (error && isMissingSchemaError(error)) return null
  check(error)
  return (data as any)?.admin_id ?? null
}

export const canTakeOver = (role: string) => role === "super_admin" || role === "admin"
