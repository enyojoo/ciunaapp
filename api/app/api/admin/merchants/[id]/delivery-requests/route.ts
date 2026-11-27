import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { storeVendorId } from "@/lib/marketplace/pickup-points-store"

/** Office switch: turn delivery requests on or off for one merchant. A reason is required and goes in the audit log. */
export const PATCH = adminRoute("merchants.manage", async (req, admin, params) => {
  const body = await readJson(req)
  assert(typeof body.enabled === "boolean", "ENABLED_REQUIRED", 422)
  const reason = String(body.reason || "").trim().slice(0, 500)
  assert(reason.length >= 3, "REASON_REQUIRED", 422)
  const vendorId = await storeVendorId(params.id)
  const db = createServerClient()
  const current = await db.from("hub_vendors").select("delivery_requests_enabled").eq("id", vendorId).maybeSingle()
  check(current.error)
  // updated_at changes with the switch, so a checkout opened before it must be quoted again.
  check((await db.from("hub_vendors").update({ delivery_requests_enabled: body.enabled, updated_at: new Date().toISOString() }).eq("id", vendorId)).error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, merchantId: params.id, action: "delivery_requests.office_set", entityType: "hub_vendor", entityId: vendorId, details: { reason, before: (current.data as any)?.delivery_requests_enabled === true, after: body.enabled } })
  return { ok: true, deliveryRequests: body.enabled }
})
