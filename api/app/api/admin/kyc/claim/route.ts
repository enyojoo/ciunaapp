import { adminRoute, readJson } from "@/lib/merchant/http"
import { MerchantError, assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { createServerClient } from "@/lib/supabase"
import { isMissingSchemaError } from "@/lib/safe-select"
import { canTakeOver, claimHolder } from "@/lib/office/claims"

/** Claim a customer's verification (?user=), or release it ({ "release": true }). The second claimer gets 409 CLAIMED_BY_OTHER. */
export const POST = adminRoute("users.manage", async (req, admin) => {
  const userId = String(new URL(req.url).searchParams.get("user") || "").trim()
  assert(userId.length > 0 && userId.length <= 80, "INVALID_REQUEST", 400)
  const body = await readJson(req).catch(() => ({} as Record<string, any>))
  const db = createServerClient()
  const holder = await claimHolder(db, "kyc", userId)
  if (holder && holder !== admin.id && !canTakeOver(admin.role)) throw new MerchantError("CLAIMED_BY_OTHER", 409)
  if (body.release === true) {
    if (holder) check((await db.from("office_claims").delete().eq("entity_type", "kyc").eq("entity_id", userId).eq("admin_id", holder)).error)
  } else if (holder !== admin.id) {
    if (holder) check((await db.from("office_claims").delete().eq("entity_type", "kyc").eq("entity_id", userId).eq("admin_id", holder)).error)
    const { error } = await db.from("office_claims").insert({ entity_type: "kyc", entity_id: userId, admin_id: admin.id })
    if (error && isMissingSchemaError(error)) throw new MerchantError("FEATURE_NOT_ENABLED", 503)
    if (error?.code === "23505") throw new MerchantError("CLAIMED_BY_OTHER", 409)
    check(error)
  }
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: body.release === true ? "kyc.released" : "kyc.claimed", entityType: "user", entityId: userId })
  return { ok: true }
})
