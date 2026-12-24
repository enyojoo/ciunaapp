import { adminRoute, readJson } from "@/lib/merchant/http"
import { MerchantError, assert } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { moneyError } from "@/lib/merchant/money"
import { createServerClient } from "@/lib/supabase"
import { isMissingSchemaError } from "@/lib/safe-select"
import { isUuid } from "@/lib/merchant/office"

/** Hold a payout, or release the hold. Body: { action: "hold" | "release", note }. Both need a note and are audited. */
export const POST = adminRoute("finance.manage", async (req, admin, params) => {
  const body = await readJson(req)
  assert(body.action === "hold" || body.action === "release", "INVALID_ACTION")
  assert(isUuid(params.id), "PAYOUT_NOT_FOUND", 404)
  const note = String(body.note || "").trim().slice(0, 1000)
  assert(note.length >= 3, "REASON_REQUIRED", 422)
  const release = body.action === "release"
  const { error } = await createServerClient().rpc("office_payout_hold", { p_payout: params.id, p_admin: admin.id, p_note: note, p_release: release })
  if (error) {
    if (isMissingSchemaError(error) || error.code === "PGRST202" || error.code === "42883") throw new MerchantError("FEATURE_NOT_ENABLED", 503)
    moneyError(error)
  }
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: release ? "payout.hold_released" : "payout.held", entityType: "payout", entityId: params.id, details: { reason: note } })
  return { ok: true }
})
