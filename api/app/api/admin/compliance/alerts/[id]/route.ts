import { adminRoute, readJson } from "@/lib/merchant/http"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { createServerClient } from "@/lib/supabase"
import { nextAlertStatus } from "@/lib/office/compliance"

export const dynamic = "force-dynamic"

/** Evidence for one alert: what this customer sent in the last 30 days, earlier alerts, and identity checks. */
export const GET = adminRoute("users.read", async (_req, _admin, params) => {
  const db = createServerClient()
  const found = await db.from("compliance_alerts").select("id, user_id").eq("id", params.id).maybeSingle()
  check(found.error)
  assert(found.data, "NOT_FOUND", 404)
  const userId = (found.data as any).user_id
  const since = new Date(Date.now() - 30 * 24 * 3600_000).toISOString()
  const [sent, earlier, kyc] = await Promise.all([
    db.from("transactions").select("send_amount, send_currency, status").eq("user_id", userId).eq("transaction_source", "send").gte("created_at", since),
    db.from("compliance_alerts").select("id", { count: "exact", head: true }).eq("user_id", userId).neq("id", params.id),
    db.from("kyc_submissions").select("type, status").eq("user_id", userId),
  ])
  check(sent.error)
  const totals: Record<string, { amount: number; count: number }> = {}
  for (const x of (sent.data || []) as any[]) {
    if (["failed", "cancelled"].includes(x.status)) continue
    const row = (totals[x.send_currency] ||= { amount: 0, count: 0 })
    row.amount += Number(x.send_amount) || 0
    row.count += 1
  }
  return { totals, earlierAlerts: earlier.count ?? 0, kyc: kyc.data || [] }
})

/** Decide an alert. Body: { action: "escalate" | "clear", note }. */
export const POST = adminRoute("compliance.manage", async (req, admin, params) => {
  const body = await readJson(req)
  assert(body.action === "escalate" || body.action === "clear", "INVALID_REQUEST")
  const note = String(body.note || "").trim().slice(0, 2000)
  assert(note.length >= 3, "REASON_REQUIRED", 422)
  const db = createServerClient()
  const found = await db.from("compliance_alerts").select("*").eq("id", params.id).maybeSingle()
  check(found.error)
  assert(found.data, "NOT_FOUND", 404)
  const alert = found.data as any
  const status = nextAlertStatus(alert, body.action, admin)
  const at = new Date().toISOString()
  const patch = status === "escalated" ? { status, escalated_by: admin.id, escalated_at: at, escalation_note: note } : { status, cleared_by: admin.id, cleared_at: at, clear_note: note }
  // Only from the state just read, so two people cannot decide the same alert.
  const { data, error } = await db.from("compliance_alerts").update(patch).eq("id", params.id).eq("status", alert.status).select("id")
  check(error)
  assert(data?.length, "INVALID_TRANSITION", 409)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: status === "escalated" ? "compliance.escalated" : "compliance.cleared", entityType: "compliance_alert", entityId: params.id, details: { ref: alert.ref, transaction: alert.transaction_id, note } })
  return { ok: true, status }
})
