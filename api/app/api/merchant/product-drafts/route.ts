import { merchantRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"

export const dynamic = "force-dynamic"

/** The store's unfinished product edits, newest first. `available` is false until product-drafts.sql has been run. */
export const GET = merchantRoute("catalog", async (_req, { merchant }) => {
  const { data, error } = await createServerClient().from("product_drafts").select("id, product_id, base, form, updated_at").eq("merchant_id", merchant.id).order("updated_at", { ascending: false }).limit(100)
  if (isMissingSchemaError(error)) return { drafts: [], available: false }
  check(error)
  return { drafts: data || [], available: true }
})
