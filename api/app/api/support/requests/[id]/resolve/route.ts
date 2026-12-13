import { authedRoute } from "@/lib/merchant/http"
import { resolveByCustomer } from "@/lib/support"

/** The customer says the request is sorted. Replying later reopens it. */
export const POST = authedRoute(async (_req, user, params) => {
  await resolveByCustomer(user.id, String(params.id))
  return { ok: true }
})
