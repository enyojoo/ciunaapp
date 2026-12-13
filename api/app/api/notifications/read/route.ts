import { authedRoute } from "@/lib/merchant/http"
import { markNotificationsRead } from "@/lib/notifications"

export const POST = authedRoute(async (_req, user) => {
  await markNotificationsRead(user.id)
  return { ok: true }
})
