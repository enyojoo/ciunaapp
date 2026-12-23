import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { adminCan, type AdminPermission } from "@/lib/admin-roles"
import { isUuid } from "@/lib/merchant/office"
import { applyChange, OPERATIONS, type ChangeKind } from "@/lib/office/changes"

/**
 * Decide a waiting change. Body { action: "approve" | "reject" | "cancel", reason? }.
 * approve/reject need the change's permission and a different person than the requester; cancel is the requester's.
 * -> approve: { status: "approved", result } ; otherwise { status }
 */
export const POST = adminRoute("merchants.read", async (req, admin, params) => {
  assert(isUuid(params.id), "REQUEST_NOT_FOUND", 404)
  const body = await readJson(req)
  const action = body.action as "approve" | "reject" | "cancel"
  assert(["approve", "reject", "cancel"].includes(action), "INVALID_ACTION")
  const reason = String(body.reason || "").trim().slice(0, 1000) || null
  const db = createServerClient()
  const found = await db.from("office_change_requests").select("*").eq("id", params.id).maybeSingle()
  check(found.error)
  const request = found.data as any
  assert(request, "REQUEST_NOT_FOUND", 404)
  assert(request.status === "pending", "REQUEST_NOT_PENDING", 409)
  if (action === "cancel") assert(request.requested_by === admin.id, "NOT_YOUR_REQUEST", 403)
  else {
    assert(adminCan(admin.role, request.permission as AdminPermission), "FORBIDDEN", 403, { permission: request.permission })
    assert(request.requested_by !== admin.id, "SECOND_PERSON_REQUIRED", 403)
  }
  assert(request.kind in OPERATIONS, "REQUEST_UNKNOWN_KIND", 409)

  const status = action === "approve" ? "approved" : action === "reject" ? "rejected" : "cancelled"
  // Claim it first, so two approvers cannot apply it twice.
  const claim = await db.from("office_change_requests").update({ status, decided_by: admin.id, decided_at: new Date().toISOString(), decision_reason: reason }).eq("id", request.id).eq("status", "pending").select("id").maybeSingle()
  check(claim.error)
  assert(claim.data, "REQUEST_NOT_PENDING", 409)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: `change.${status}`, entityType: "office_change_request", entityId: request.id, details: { kind: request.kind, summary: request.summary, requestedBy: request.requested_by, reason } })
  if (action !== "approve") return { status }
  try {
    const result = await applyChange(request.kind as ChangeKind, request.payload, { id: admin.id, role: admin.role }, { requestId: request.id, requestedBy: request.requested_by })
    return { status, result }
  } catch (e) {
    await db.from("office_change_requests").update({ status: "pending", decided_by: null, decided_at: null, decision_reason: null }).eq("id", request.id)
    throw e
  }
})
