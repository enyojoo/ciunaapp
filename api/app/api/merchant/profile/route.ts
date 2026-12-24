import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check, assert } from "@/lib/merchant/errors"
import { pickEditable, syncStorefrontFields } from "@/lib/merchant/service"
import { isMissingSchemaError } from "@/lib/safe-select"
import { audit } from "@/lib/merchant/audit"
import type { MerchantRow } from "@/lib/merchant/auth"

export const GET = merchantRoute(null, async (_req, { merchant, role }) => ({ merchant, role }))

export const PATCH = merchantRoute("profile", async (req, { user, merchant }) => {
  assert(merchant.status !== "suspended", "MERCHANT_SUSPENDED", 403)
  const patch = pickEditable(await readJson(req), merchant)
  assert(Object.keys(patch).length > 0, "NOTHING_TO_UPDATE")
  const { data, error } = await createServerClient()
    .from("merchants")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", merchant.id)
    .select("*")
    .single()
  // The three fields from profile-fields.sql: say so plainly until it has been run.
  assert(!(isMissingSchemaError(error) && ["name_translations", "cuisine", "intro_video_url"].some((k) => k in patch)), "PROFILE_FIELDS_NOT_READY", 409)
  check(error)
  await syncStorefrontFields(data as MerchantRow)
  await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: "merchant.profile_updated", entityType: "merchant", entityId: merchant.id, details: { fields: Object.keys(patch) } })
  return { merchant: data }
})
