import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { tableExists } from "@/lib/merchant/messages"
import { hasAuthenticator, tokenAssurance, twoStepRequired } from "@/lib/merchant/two-step"

/** What the acting person still needs, and whether the business requires two-step sign-in. Any member may read it. */
export const GET = merchantRoute(null, async (_req, { merchant, role }) => ({
  available: await tableExists("merchant_security"),
  required: await twoStepRequired(merchant.id),
  canChange: role === "owner",
}))

/** Only the owner, signed in with their own authenticator, can require it. */
export const PUT = merchantRoute(null, async (req, { user, merchant, role }) => {
  assert(role === "owner", "FORBIDDEN", 403)
  assert(await tableExists("merchant_security"), "NOT_AVAILABLE", 409)
  const required = (await readJson(req)).required === true
  assert(tokenAssurance(req) === "aal2" && (await hasAuthenticator(user.id)), "TWO_STEP_NEEDED", 403)
  const { error } = await createServerClient().from("merchant_security").upsert({ merchant_id: merchant.id, require_two_step: required, updated_by: user.id, updated_at: new Date().toISOString() })
  check(error)
  await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: required ? "security.two_step_required" : "security.two_step_optional", entityType: "merchant", entityId: merchant.id })
  return { required }
})
