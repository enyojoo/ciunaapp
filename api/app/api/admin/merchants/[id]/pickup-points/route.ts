import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { getMerchant } from "@/lib/merchant/service"
import { cleanPointInput, POINT_COLUMNS, toSellerPoint, type PickupPointRow } from "@/lib/marketplace/pickup-points"
import { storeVendorId } from "@/lib/marketplace/pickup-points-store"

const MAX_POINTS = 20

/** A merchant's pickup points, inactive ones included, plus whether delivery requests are on. Office reads the same shape the seller sees. */
export const GET = adminRoute("merchants.read", async (_req, _admin, params) => {
  const vendorId = await storeVendorId(params.id)
  const db = createServerClient()
  const [points, vendor] = await Promise.all([
    db.from("vendor_pickup_points").select(POINT_COLUMNS).eq("vendor_id", vendorId).order("sort").order("created_at"),
    db.from("hub_vendors").select("delivery_requests_enabled").eq("id", vendorId).maybeSingle(),
  ])
  check(points.error)
  check(vendor.error)
  return { points: ((points.data || []) as unknown as PickupPointRow[]).map(toSellerPoint), deliveryRequests: (vendor.data as any)?.delivery_requests_enabled === true }
})

/** Office override: adds a point for the merchant. A reason is required and goes in the audit log. */
export const POST = adminRoute("merchants.manage", async (req, admin, params) => {
  const body = await readJson(req)
  const reason = String(body.reason || "").trim().slice(0, 500)
  assert(reason.length >= 3, "REASON_REQUIRED", 422)
  const merchant = await getMerchant(params.id)
  const vendorId = await storeVendorId(merchant.id)
  const db = createServerClient()
  const existing = await db.from("vendor_pickup_points").select("id", { count: "exact", head: true }).eq("vendor_id", vendorId)
  check(existing.error)
  assert((existing.count ?? 0) < MAX_POINTS, "TOO_MANY_POINTS", 409)
  const clean = cleanPointInput(body, { create: true, defaultTimeZone: (merchant as any).time_zone || "Europe/Moscow" })
  const { data, error } = await db.from("vendor_pickup_points").insert({ vendor_id: vendorId, ...clean }).select(POINT_COLUMNS).single()
  if (error?.code === "23505") assert(false, "POINT_NAME_TAKEN", 409)
  check(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, merchantId: merchant.id, action: "pickup_point.office_created", entityType: "vendor_pickup_point", entityId: (data as any).id, details: { name: clean.name, reason } })
  return { point: toSellerPoint(data as unknown as PickupPointRow) }
})
