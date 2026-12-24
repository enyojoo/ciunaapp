import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { submitChange } from "@/lib/office/changes"

export const dynamic = "force-dynamic"

export const GET = adminRoute("settings.manage", async () => {
  const { data, error } = await createServerClient().from("send_limits").select("*").order("level")
  check(error)
  return { limits: data || [] }
})

/**
 * Replace the limit for one plan: { level, currency, monthlyAmount, dailyAmount?, minPerTransfer?, maxPerTransfer?, reason },
 * or { level, remove: true, reason }. The reason is kept in the audit log, and the second approver sees it.
 */
export const PUT = adminRoute("settings.manage", async (req, admin) => {
  const body = await readJson(req)
  const reason = String(body.reason || "").trim().slice(0, 500)
  assert(reason.length >= 3, "REASON_REQUIRED", 422)
  const result = await submitChange(admin, "send_limit.set", body)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "send_limit.reason", entityType: "send_limit", entityId: String(Number(body.level)), details: { reason, requestId: result.pendingApproval ? result.requestId : null } })
  return result
})
