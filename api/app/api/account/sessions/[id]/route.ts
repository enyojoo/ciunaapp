import { authedRoute } from "@/lib/merchant/http"
import { MerchantError } from "@/lib/merchant/errors"
import { rateLimit } from "@/lib/rate-limit"
import { createServerClient } from "@/lib/supabase"
import { getAccessTokenFromRequest } from "@/lib/supabase-server-helpers"
import { sessionIdOf } from "@/lib/account/sessions"

export const dynamic = "force-dynamic"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Signs one other device out. The caller's own session is ended with Log out instead. */
export const DELETE = authedRoute(async (req, user, params) => {
  if (!(await rateLimit(`session-revoke:${user.id}`, 20, 3600))) throw new MerchantError("RATE_LIMITED", 429)
  const id = String(params.id)
  if (!UUID.test(id) || id === sessionIdOf(getAccessTokenFromRequest(req))) throw new MerchantError("NOT_FOUND", 404)
  const { data, error } = await createServerClient().rpc("user_session_revoke", { p_user: user.id, p_session: id })
  if (error) throw new MerchantError("SIGN_OUT_FAILED", 500)
  if (!data) throw new MerchantError("NOT_FOUND", 404)
  return { ok: true }
})
