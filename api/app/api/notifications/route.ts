import { authedRoute } from "@/lib/merchant/http"
import { listNotifications } from "@/lib/notifications"

export const dynamic = "force-dynamic"

export const GET = authedRoute(async (_req, user) => listNotifications(user.id))
