import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { cleanPointInput, openOrderCounts, POINT_COLUMNS, toSellerPoint, type PickupPointRow } from "@/lib/marketplace/pickup-points"
import { storeVendorId } from "@/lib/marketplace/pickup-points-store"

const MAX_POINTS = 20

/** All of the store's pickup points, inactive ones included, for the seller's settings screen. */
export const GET = merchantRoute("catalog", async (_req, { merchant }) => {
  const vendorId = await storeVendorId(merchant.id)
  const { data, error } = await createServerClient().from("vendor_pickup_points").select(POINT_COLUMNS).eq("vendor_id", vendorId).order("sort").order("created_at")
  check(error)
  const rows = (data || []) as unknown as PickupPointRow[]
  const open = await openOrderCounts(rows.map((p) => p.id))
  return { points: rows.map((p) => toSellerPoint(p, open.get(p.id) ?? 0)) }
})

export const POST = merchantRoute("catalog", async (req, { user, merchant }) => {
  const vendorId = await storeVendorId(merchant.id)
  const body = await readJson(req)
  const db = createServerClient()
  const existing = await db.from("vendor_pickup_points").select("id", { count: "exact", head: true }).eq("vendor_id", vendorId)
  check(existing.error)
  assert((existing.count ?? 0) < MAX_POINTS, "TOO_MANY_POINTS", 409)
  const clean = cleanPointInput(body, { create: true, defaultTimeZone: merchant.time_zone || "Europe/Moscow" })
  const { data, error } = await db.from("vendor_pickup_points").insert({ vendor_id: vendorId, ...clean }).select(POINT_COLUMNS).single()
  if (error?.code === "23505") assert(false, "POINT_NAME_TAKEN", 409)
  check(error)
  await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: "pickup_point.created", entityType: "vendor_pickup_point", entityId: (data as any).id, details: { name: clean.name } })
  return { point: toSellerPoint(data as unknown as PickupPointRow) }
})
