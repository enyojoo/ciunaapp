import { adminRoute, readJson } from "@/lib/merchant/http"
import { assert, check, MerchantError } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { createServerClient } from "@/lib/supabase"

export const dynamic = "force-dynamic"

/** Office wording to the stored users.kyc_status. */
const KYC_STATUS: Record<string, string> = {
  verified: "approved", approved: "approved", rejected: "rejected", pending: "not_started", unverified: "not_started", not_started: "not_started", in_review: "in_review",
}

/** Set a customer's verification flag (users.manage). PATCH { verification_status, reason? } -> { user } */
export const PATCH = adminRoute("users.manage", async (req, admin, params) => {
  const { verification_status, reason } = await readJson(req)
  const kyc = typeof verification_status === "string" && Object.hasOwn(KYC_STATUS, verification_status) ? KYC_STATUS[verification_status] : null
  assert(kyc, "INVALID_REQUEST", 400)
  const db = createServerClient()
  const before = await db.from("users").select("kyc_status").eq("id", params.id).maybeSingle()
  check(before.error)
  if (!before.data) throw new MerchantError("USER_NOT_FOUND", 404)
  const { data, error } = await db
    .from("users")
    .update({ kyc_status: kyc, updated_at: new Date().toISOString() })
    .eq("id", params.id)
    .select("id,email,first_name,last_name,status,kyc_status,updated_at")
    .single()
  if (error) throw new MerchantError("UNAVAILABLE", 503)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "user.verification_changed", entityType: "user", entityId: params.id, details: { from: (before.data as { kyc_status?: string }).kyc_status ?? null, kyc_status: kyc, reason: reason ? String(reason).slice(0, 500) : null } })
  return { user: data }
})
