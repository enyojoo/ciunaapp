import { authedRoute } from "@/lib/merchant/http"
import { MerchantError } from "@/lib/merchant/errors"
import { LIMITS, rateLimit } from "@/lib/rate-limit"
import { createServerClient } from "@/lib/supabase"
import { getAccessTokenFromRequest } from "@/lib/supabase-server-helpers"

export const dynamic = "force-dynamic"

/** Signs the customer out of every other device. The session making this call stays signed in. */
export const POST = authedRoute(async (req, user) => {
  if (!(await rateLimit(`signout-others:${user.id}`, 5, 3600))) throw new MerchantError("RATE_LIMITED", 429)
  const token = getAccessTokenFromRequest(req)
  if (!token) throw new MerchantError("UNAUTHORIZED", 401)
  const db = createServerClient()
  const { error } = await db.auth.admin.signOut(token, "others")
  if (error) {
    console.error("sign out others", error.message)
    throw new MerchantError("SIGN_OUT_FAILED", 500)
  }
  return { ok: true }
})
