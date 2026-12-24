import { adminRoute } from "@/lib/merchant/http"
import { assert } from "@/lib/merchant/errors"
import { isUuid } from "@/lib/merchant/office"
import { loadLimitState } from "@/lib/limits"

export const dynamic = "force-dynamic"

/** A customer's send limit and how much of it they have used, as the app shows it to them. */
export const GET = adminRoute("users.read", async (_req, _admin, params) => {
  assert(isUuid(params.id), "USER_NOT_FOUND", 404)
  const state = await loadLimitState(params.id)
  return { limit: state.current, level: state.level }
})
