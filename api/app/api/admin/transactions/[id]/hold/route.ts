import { adminRoute, readJson } from "@/lib/merchant/http"
import { MerchantError, assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isMissingSchemaError } from "@/lib/safe-select"
import { createServerClient } from "@/lib/supabase"

export const dynamic = "force-dynamic"

const CODES = ["TRANSFER_NOT_FOUND", "REASON_REQUIRED", "INVALID_TRANSITION"] as const

/**
 * Put a Send transfer on hold, or release it. Body: { release?: boolean, note }. A held transfer cannot be completed;
 * payments are still recorded (office-screens.sql).
 */
export const POST = adminRoute("transactions.manage", async (req, admin, params) => {
  const body = await readJson(req)
  const release = body.release === true
  const note = String(body.note || "").trim().slice(0, 1000)
  assert(note.length >= 3, "REASON_REQUIRED", 422)
  const db = createServerClient()
  const { data, error } = await db.from("transactions").select("*").eq("transaction_id", params.id).maybeSingle()
  check(error)
  assert(data, "TRANSFER_NOT_FOUND", 404)
  // Orders and referral withdrawals are settled elsewhere, so a hold here would not stop them.
  assert((data.transaction_source ?? "send") !== "hub" && !String(data.reference || "").startsWith("REFERRAL_PAYOUT:"), "NOT_A_TRANSFER", 409)
  const { error: failed } = await db.rpc("office_transfer_hold", { p_transaction: params.id, p_admin: admin.id, p_note: note, p_release: release })
  if (failed) {
    if (failed.code === "PGRST202" || isMissingSchemaError(failed)) throw new MerchantError("HOLDS_UNAVAILABLE", 503)
    const code = CODES.find((c) => failed.message?.includes(c))
    if (code) throw new MerchantError(code, code === "TRANSFER_NOT_FOUND" ? 404 : 409)
    check(failed)
  }
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: release ? "transaction.hold_released" : "transaction.held", entityType: "transaction", entityId: params.id, details: { reason: note } })
  return { ok: true }
})
