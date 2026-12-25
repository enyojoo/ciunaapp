import { adminRoute, readJson } from "@/lib/merchant/http"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { createServerClient } from "@/lib/supabase"

export const dynamic = "force-dynamic"

/** Does this account (customer or staff) have an authenticator? */
export const GET = adminRoute("roles.manage", async (req) => {
  const { data, error } = await createServerClient().auth.admin.mfa.listFactors({ userId: String(req.nextUrl.searchParams.get("user") || "") })
  check(error)
  return { enabled: Boolean(data?.factors?.some((f) => f.status === "verified")) }
})

/**
 * Removes the authenticator of someone who lost it, so they can sign in with their password and set up a new one.
 * Super admin only, never on yourself, always with a reason. Body: { userId, reason }.
 */
export const POST = adminRoute("roles.manage", async (req, admin) => {
  const body = await readJson(req)
  const userId = String(body.userId || "")
  const reason = String(body.reason || "").trim().slice(0, 1000)
  assert(reason.length >= 3, "REASON_REQUIRED", 422)
  assert(userId !== admin.id, "NOT_YOURSELF", 409)
  const mfa = createServerClient().auth.admin.mfa
  const { data, error } = await mfa.listFactors({ userId })
  check(error)
  const factors = data?.factors || []
  assert(factors.length, "NOT_FOUND", 404)
  // Written first: a removed second step without a record is worse than a record of one that failed.
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "account.two_step_reset", entityType: "user", entityId: userId, details: { reason } })
  for (const f of factors) check((await mfa.deleteFactor({ id: f.id, userId })).error)
  return { ok: true }
})
