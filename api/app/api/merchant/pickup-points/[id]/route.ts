import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { cleanPointInput, POINT_COLUMNS, toSellerPoint, type PickupPointRow } from "@/lib/marketplace/pickup-points"
import { storeVendorId } from "@/lib/marketplace/pickup-points-store"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function ownedPoint(merchantId: string, id: string) {
  assert(UUID.test(id), "POINT_NOT_FOUND", 404)
  const vendorId = await storeVendorId(merchantId)
  const { data, error } = await createServerClient().from("vendor_pickup_points").select(POINT_COLUMNS).eq("id", id).eq("vendor_id", vendorId).maybeSingle()
  check(error)
  assert(data, "POINT_NOT_FOUND", 404)
  return data as unknown as PickupPointRow
}

export const PATCH = merchantRoute("catalog", async (req, { user, merchant }, params) => {
  const point = await ownedPoint(merchant.id, params.id)
  const body = await readJson(req)
  const clean = cleanPointInput(body, { create: false, defaultTimeZone: point.time_zone })
  assert(Object.keys(clean).length > 0, "NOTHING_TO_UPDATE", 422)
  const { data, error } = await createServerClient().from("vendor_pickup_points").update({ ...clean, updated_at: new Date().toISOString() }).eq("id", point.id).select(POINT_COLUMNS).single()
  if (error?.code === "23505") assert(false, "POINT_NAME_TAKEN", 409)
  check(error)
  await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: "pickup_point.updated", entityType: "vendor_pickup_point", entityId: point.id, details: { fields: Object.keys(clean) } })
  return { point: toSellerPoint(data as unknown as PickupPointRow) }
})

/** A point that orders refer to is switched off instead of deleted, so those orders keep their pickup details. */
export const DELETE = merchantRoute("catalog", async (_req, { user, merchant }, params) => {
  const point = await ownedPoint(merchant.id, params.id)
  const db = createServerClient()
  const used = await db.from("marketplace_orders").select("id", { count: "exact", head: true }).eq("pickup_point_id", point.id)
  check(used.error)
  if ((used.count ?? 0) > 0) {
    check((await db.from("vendor_pickup_points").update({ active: false, updated_at: new Date().toISOString() }).eq("id", point.id)).error)
    await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: "pickup_point.deactivated", entityType: "vendor_pickup_point", entityId: point.id, details: {} })
    return { ok: true, deactivated: true }
  }
  const removed = await db.from("vendor_pickup_points").delete().eq("id", point.id)
  if (removed.error?.code === "23503") {
    // An order took the point between the count and the delete: keep the row, switch it off.
    check((await db.from("vendor_pickup_points").update({ active: false, updated_at: new Date().toISOString() }).eq("id", point.id)).error)
    await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: "pickup_point.deactivated", entityType: "vendor_pickup_point", entityId: point.id, details: {} })
    return { ok: true, deactivated: true }
  }
  check(removed.error)
  await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: "pickup_point.deleted", entityType: "vendor_pickup_point", entityId: point.id, details: { name: point.name } })
  return { ok: true, deactivated: false }
})
