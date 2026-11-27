import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { cleanPointInput, POINT_COLUMNS, toSellerPoint, type PickupPointRow } from "@/lib/marketplace/pickup-points"
import { storeVendorId } from "@/lib/marketplace/pickup-points-store"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function pointOf(merchantId: string, id: string) {
  assert(UUID.test(id), "POINT_NOT_FOUND", 404)
  const vendorId = await storeVendorId(merchantId)
  const { data, error } = await createServerClient().from("vendor_pickup_points").select(POINT_COLUMNS).eq("id", id).eq("vendor_id", vendorId).maybeSingle()
  check(error)
  assert(data, "POINT_NOT_FOUND", 404)
  return data as unknown as PickupPointRow
}
const reasonOf = (body: Record<string, any>) => {
  const reason = String(body.reason || "").trim().slice(0, 500)
  assert(reason.length >= 3, "REASON_REQUIRED", 422)
  return reason
}

/** Office override of one pickup point. The audit entry keeps the reason and the values before and after, so it can be reverted. */
export const PATCH = adminRoute("merchants.manage", async (req, admin, params) => {
  const body = await readJson(req)
  const reason = reasonOf(body)
  const point = await pointOf(params.id, params.pointId)
  const clean = cleanPointInput(body, { create: false, defaultTimeZone: point.time_zone })
  assert(Object.keys(clean).length > 0, "NOTHING_TO_UPDATE", 422)
  const before = Object.fromEntries(Object.keys(clean).map((k) => [k, (point as any)[k]]))
  const { data, error } = await createServerClient().from("vendor_pickup_points").update({ ...clean, updated_at: new Date().toISOString() }).eq("id", point.id).select(POINT_COLUMNS).single()
  if (error?.code === "23505") assert(false, "POINT_NAME_TAKEN", 409)
  check(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, merchantId: params.id, action: "pickup_point.office_updated", entityType: "vendor_pickup_point", entityId: point.id, details: { reason, before, after: clean } })
  return { point: toSellerPoint(data as unknown as PickupPointRow) }
})

/** Switches the point off (never deletes: orders refer to it). */
export const DELETE = adminRoute("merchants.manage", async (req, admin, params) => {
  const body = await readJson(req).catch(() => ({}) as Record<string, any>)
  const reason = reasonOf(body)
  const point = await pointOf(params.id, params.pointId)
  check((await createServerClient().from("vendor_pickup_points").update({ active: false, updated_at: new Date().toISOString() }).eq("id", point.id)).error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, merchantId: params.id, action: "pickup_point.office_deactivated", entityType: "vendor_pickup_point", entityId: point.id, details: { reason, before: { active: point.active } } })
  return { ok: true }
})
