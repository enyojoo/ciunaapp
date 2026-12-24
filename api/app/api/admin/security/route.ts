import { adminRoute, readJson } from "@/lib/merchant/http"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { createServerClient } from "@/lib/supabase"

export const dynamic = "force-dynamic"

/**
 * Records that a staff member turned their own authenticator on or off. Office does the change with Supabase; this
 * checks the account before writing it down. Body: { enabled }.
 */
export const POST = adminRoute("support.read", async (req, admin) => {
  const enabled = (await readJson(req)).enabled === true
  const { data, error } = await createServerClient().auth.admin.getUserById(admin.id)
  check(error)
  const has = Boolean(data.user?.factors?.some((f) => f.status === "verified"))
  assert(has === enabled, "INVALID_TRANSITION", 409)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: enabled ? "staff.two_step_enabled" : "staff.two_step_removed", entityType: "admin_user", entityId: admin.id })
  return { ok: true }
})
