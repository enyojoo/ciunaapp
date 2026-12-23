import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { checkAction } from "@/lib/marketplace/office-actions"
import { broadcastLanguage } from "@/lib/broadcasts"

export const dynamic = "force-dynamic"

/** How many customers would get it. { audience?: { language? } } -> { recipients, optedOut } */
export const POST = adminRoute("notifications.broadcast", async (req) => {
  const language = broadcastLanguage((await readJson(req)).audience)
  const { data, error } = await createServerClient().rpc("broadcast_preview", { p_language: language })
  checkAction(error)
  return data as { recipients: number; optedOut: number }
})
