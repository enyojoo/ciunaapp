import { resolveAppUrl } from "@ciuna/shared"
import { authedRoute, readJson } from "@/lib/merchant/http"
import { assert } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { rateLimit } from "@/lib/rate-limit"
import { getAccessTokenFromRequest } from "@/lib/supabase-server-helpers"
import { emailChanges, parseNewEmail, recordEmailChange, requestAuthEmailChange, syncProfileEmail } from "@/lib/account/email-change"

export const dynamic = "force-dynamic"

/** -> { email, pending: { newEmail, requestedAt } | null }. Also copies a confirmed email to the profile. */
export const GET = authedRoute(async (_req, user) => {
  await syncProfileEmail(user.id, user.email, user.profile?.email)
  const open = (await emailChanges(user.id))?.find((c) => c.status === "requested" && c.new_email.toLowerCase() !== user.email.toLowerCase())
  return { email: user.email, pending: open ? { newEmail: open.new_email, requestedAt: open.requested_at } : null }
})

/** Start a change: { newEmail } -> { pending }. Nothing changes until the customer confirms from the email sent to them. */
export const POST = authedRoute(async (req, user) => {
  assert(!user.isAdmin, "NOT_ALLOWED", 403)
  assert(await rateLimit(`email-change:${user.id}`, 3, 3600), "RATE_LIMITED", 429)
  const newEmail = parseNewEmail((await readJson(req)).newEmail, user.email)
  await requestAuthEmailChange(getAccessTokenFromRequest(req)!, newEmail, `${resolveAppUrl()}/profile`)
  await recordEmailChange(user.id, user.email, newEmail)
  await audit({ actorKind: "system", actorId: user.id, action: "account.email_change_requested", entityType: "user", entityId: user.id })
  return { pending: { newEmail, requestedAt: new Date().toISOString() } }
})
