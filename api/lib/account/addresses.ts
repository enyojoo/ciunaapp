/** Saved delivery addresses. Works on the original table too: the extra fields appear once saved-addresses.sql has run. */
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"

export const MAX_ADDRESSES = 20
const EXTRA = ["label", "recipient_name", "note", "is_default", "city", "district"] as const

export function toAddress(r: Record<string, any>) {
  return {
    id: String(r.id),
    label: r.label ?? null,
    recipientName: r.recipient_name ?? null,
    addressLine: String(r.address_line ?? ""),
    phone: String(r.phone ?? ""),
    city: r.city ?? null,
    district: r.district ?? null,
    note: r.note ?? null,
    isDefault: Boolean(r.is_default),
    createdAt: r.created_at,
  }
}

/** Validates the body into columns. With `partial`, only the fields sent are written. */
export function addressColumns(body: Record<string, any>, partial = false): Record<string, any> {
  const out: Record<string, any> = {}
  const text = (key: string, column: string, max: number) => {
    if (!(key in body)) return
    const v = String(body[key] ?? "").trim()
    assert(v.length <= max, "ADDRESS_FIELD_TOO_LONG", 400, { field: key })
    out[column] = v || null
  }
  text("label", "label", 40)
  text("recipientName", "recipient_name", 120)
  text("city", "city", 80)
  text("district", "district", 80)
  text("note", "note", 300)
  if (!partial || "addressLine" in body) {
    const line = String(body.addressLine ?? "").trim()
    assert(line.length >= 5 && line.length <= 2000, "ADDRESS_REQUIRED", 400)
    out.address_line = line
  }
  if (!partial || "phone" in body) {
    const phone = String(body.phone ?? "").trim()
    assert(phone.length >= 5 && phone.length <= 32, "PHONE_REQUIRED", 400)
    out.phone = phone
  }
  if ("isDefault" in body) out.is_default = body.isDefault === true
  return out
}

const withoutExtra = (row: Record<string, any>) => Object.fromEntries(Object.entries(row).filter(([k]) => !(EXTRA as readonly string[]).includes(k)))

export async function listAddresses(userId: string, db: any = createServerClient()) {
  const { data, error } = await db.from("delivery_addresses").select("*").eq("user_id", userId).order("created_at", { ascending: false })
  check(error)
  return ((data || []) as Record<string, any>[]).filter((r) => !r.archived_at).map(toAddress).sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
}

async function clearDefault(db: any, userId: string, keep: string) {
  const { error } = await db.from("delivery_addresses").update({ is_default: false }).eq("user_id", userId).neq("id", keep)
  if (error && !isMissingSchemaError(error)) check(error)
}

export async function createAddress(userId: string, body: Record<string, any>, db: any = createServerClient()) {
  const existing = await listAddresses(userId, db)
  assert(existing.length < MAX_ADDRESSES, "TOO_MANY_ADDRESSES", 409)
  const row: Record<string, any> = { ...addressColumns(body), user_id: userId }
  if (!existing.length) row.is_default = true
  let res = await db.from("delivery_addresses").insert(row).select("*").single()
  if (isMissingSchemaError(res.error)) res = await db.from("delivery_addresses").insert(withoutExtra(row)).select("*").single()
  check(res.error)
  if (res.data.is_default) await clearDefault(db, userId, res.data.id)
  return toAddress(res.data)
}

export async function updateAddress(userId: string, id: string, body: Record<string, any>, db: any = createServerClient()) {
  const patch: Record<string, any> = { ...addressColumns(body, true), updated_at: new Date().toISOString() }
  const run = (p: Record<string, any>) => db.from("delivery_addresses").update(p).eq("id", id).eq("user_id", userId).select("*").maybeSingle()
  let res = await run(patch)
  if (isMissingSchemaError(res.error)) res = await run(withoutExtra(patch))
  check(res.error)
  assert(res.data && !res.data.archived_at, "ADDRESS_NOT_FOUND", 404)
  if (patch.is_default) await clearDefault(db, userId, id)
  return toAddress(res.data)
}

export async function deleteAddress(userId: string, id: string, db: any = createServerClient()) {
  const { data, error } = await db.from("delivery_addresses").delete().eq("id", id).eq("user_id", userId).select("id")
  if (error?.code === "23503") {
    const archived = await db.from("delivery_addresses").update({ archived_at: new Date().toISOString(), is_default: false }).eq("id", id).eq("user_id", userId).select("id")
    assert(!isMissingSchemaError(archived.error), "ADDRESS_IN_USE", 409)
    check(archived.error)
    assert(archived.data?.length, "ADDRESS_NOT_FOUND", 404)
    return
  }
  check(error)
  assert(data?.length, "ADDRESS_NOT_FOUND", 404)
}
