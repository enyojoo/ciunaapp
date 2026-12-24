import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isMissingSchemaError } from "@/lib/safe-select"

/** { available, days }: how long the store keeps a ready order. available is false until customer-screens.sql has run. */
export const GET = merchantRoute("catalog", async (_req, { merchant }) => {
  const { data, error } = await createServerClient().from("merchants").select("pickup_hold_days").eq("id", merchant.id).maybeSingle()
  if (isMissingSchemaError(error)) return { available: false, days: null }
  check(error)
  return { available: true, days: (data as { pickup_hold_days: number | null } | null)?.pickup_hold_days ?? null }
})

export const PUT = merchantRoute("catalog", async (req, { user, merchant }) => {
  const raw = (await readJson(req)).days
  const days = raw === null || raw === "" ? null : Number(raw)
  assert(days === null || (Number.isInteger(days) && days >= 1 && days <= 30), "INVALID_INPUT", 422)
  const { error } = await createServerClient().from("merchants").update({ pickup_hold_days: days }).eq("id", merchant.id)
  assert(!isMissingSchemaError(error), "NOT_AVAILABLE", 409)
  check(error)
  await audit({ actorKind: "merchant", actorId: user.id, merchantId: merchant.id, action: "pickup_hold.updated", entityType: "merchant", entityId: merchant.id, details: { days } })
  return { days }
})
