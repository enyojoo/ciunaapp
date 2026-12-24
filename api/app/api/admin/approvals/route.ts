import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { adminCan, type AdminPermission } from "@/lib/admin-roles"
import { isMissingSchemaError } from "@/lib/safe-select"
import { makerCheckerEnabled } from "@/lib/office/changes"

export const dynamic = "force-dynamic"

/**
 * Changes waiting for a second approval, limited to what the caller may decide.
 * GET ?status=pending|approved|rejected|cancelled -> { enabled, requests: [{ id, kind, summary, payload, status, requested_by, requested_at, mine, ... }] }
 */
export const GET = adminRoute("merchants.read", async (req, admin) => {
  const status = new URL(req.url).searchParams.get("status") || "pending"
  assert(["pending", "approved", "rejected", "cancelled"].includes(status), "INVALID_STATUS")
  const db = createServerClient()
  const { data, error } = await db.from("office_change_requests").select("*").eq("status", status).order("requested_at", { ascending: false }).limit(200)
  if (isMissingSchemaError(error)) return { enabled: false, requests: [] }
  check(error)
  const requests = ((data || []) as any[])
    .filter((r) => r.requested_by === admin.id || adminCan(admin.role, r.permission as AdminPermission))
    .map((r) => ({ ...r, mine: r.requested_by === admin.id }))
  // Why the requester asked, where the change takes a reason (send limits).
  const limitIds = requests.filter((r) => r.kind === "send_limit.set").map((r) => r.id)
  if (limitIds.length) {
    const why = await db.from("audit_log").select("details").eq("action", "send_limit.reason").in("details->>requestId", limitIds)
    const byId = new Map(((why.data || []) as any[]).map((a) => [a.details?.requestId, a.details?.reason]))
    for (const r of requests) if (byId.has(r.id)) r.summary = `${r.summary}. Reason: ${byId.get(r.id)}`
  }
  return { enabled: await makerCheckerEnabled(db), requests }
})
