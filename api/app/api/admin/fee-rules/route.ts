import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { submitChange } from "@/lib/office/changes"

export const GET = adminRoute("fees.manage", async (req) => {
  const kind = new URL(req.url).searchParams.get("kind")
  let q = createServerClient().from("fee_rules").select("*, merchants(display_name)").order("scope").order("created_at", { ascending: false })
  if (kind) q = q.eq("kind", kind)
  const { data, error } = await q
  check(error)
  return { rules: data || [] }
})

/** Create or update a rule. The database checks that scope and keys agree; we translate the common mistakes. */
export const PUT = adminRoute("fees.manage", async (req, admin) => submitChange(admin, "fee_rule.save", await readJson(req)))
