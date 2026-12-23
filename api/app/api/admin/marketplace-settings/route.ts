import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { submitChange } from "@/lib/office/changes"

export const GET = adminRoute("fees.manage", async () => {
  const { data, error } = await createServerClient().from("marketplace_settings").select("*")
  check(error)
  return { settings: Object.fromEntries((data || []).map((r: any) => [r.key, r.value])) }
})

export const PUT = adminRoute("fees.manage", async (req, admin) => submitChange(admin, "marketplace_settings.update", await readJson(req)))
