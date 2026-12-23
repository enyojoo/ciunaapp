import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { submitChange } from "@/lib/office/changes"

export const dynamic = "force-dynamic"

export const GET = adminRoute("settings.manage", async () => {
  const { data, error } = await createServerClient().from("send_limits").select("*").order("level")
  check(error)
  return { limits: data || [] }
})

/** Replace the limit for one plan: { level, currency, monthlyAmount, dailyAmount?, minPerTransfer?, maxPerTransfer? }, or { level, remove: true }. */
export const PUT = adminRoute("settings.manage", async (req, admin) => submitChange(admin, "send_limit.set", await readJson(req)))
