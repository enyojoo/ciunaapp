import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { submitChange } from "@/lib/office/changes"

export const dynamic = "force-dynamic"

/** Receiving payment methods (rates.manage). GET -> { paymentMethods } ; POST { currency, type, name, ...fields } -> { paymentMethod } or { pendingApproval, requestId } */
export const GET = adminRoute("rates.manage", async () => {
  const { data, error } = await createServerClient().from("payment_methods").select("*").order("currency").order("is_default", { ascending: false })
  check(error)
  return { paymentMethods: data || [] }
})

export const POST = adminRoute("rates.manage", async (req, admin) => submitChange(admin, "payment_method.create", await readJson(req)))
