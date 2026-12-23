import { adminRoute, readJson } from "@/lib/merchant/http"
import { assert, check, MerchantError } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { createServerClient } from "@/lib/supabase"

export const dynamic = "force-dynamic"

const STATUSES = ["active", "inactive", "suspended"]

/** Set a customer account's status (users.manage). PATCH { status, reason? } -> { user } */
export const PATCH = adminRoute("users.manage", async (req, admin, params) => {
  const { status, reason } = await readJson(req)
  assert(typeof status === "string" && STATUSES.includes(status), "INVALID_REQUEST", 400)
  const db = createServerClient()
  const before = await db.from("users").select("status").eq("id", params.id).maybeSingle()
  check(before.error)
  if (!before.data) throw new MerchantError("USER_NOT_FOUND", 404)
  const { data, error } = await db
    .from("users")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", params.id)
    .select("id,email,first_name,last_name,status,kyc_status,updated_at")
    .single()
  if (error) throw new MerchantError("UNAVAILABLE", 503)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "user.status_changed", entityType: "user", entityId: params.id, details: { from: (before.data as { status?: string }).status ?? null, status, reason: reason ? String(reason).slice(0, 500) : null } })
  return { user: data }
})
