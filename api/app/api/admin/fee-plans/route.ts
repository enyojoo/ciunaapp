import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { submitChange } from "@/lib/office/changes"

export const GET = adminRoute("fees.manage", async () => {
  const { data, error } = await createServerClient().from("fee_plans").select("*").order("name")
  check(error)
  return { plans: data || [] }
})

export const PUT = adminRoute("fees.manage", async (req, admin) => submitChange(admin, "fee_plan.save", await readJson(req)))
