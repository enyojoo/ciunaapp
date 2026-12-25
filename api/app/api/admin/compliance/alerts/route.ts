import { adminRoute } from "@/lib/merchant/http"
import { assert, check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"
import { createServerClient } from "@/lib/supabase"
import { staffNames } from "@/lib/office/staff"

export const dynamic = "force-dynamic"

/** Alerts by status with the customer and the transfer behind each. `available` is false until office-controls.sql has run. */
export const GET = adminRoute("users.read", async (req) => {
  const status = req.nextUrl.searchParams.get("status") || "open"
  assert(["open", "escalated", "cleared"].includes(status), "INVALID_STATUS")
  const db = createServerClient()
  const { data, error } = await db.from("compliance_alerts").select("*").eq("status", status).order("created_at", { ascending: false }).limit(300)
  if (error && isMissingSchemaError(error)) return { available: false, alerts: [], counts: { open: 0, escalated: 0 } }
  check(error)
  const rows = (data || []) as any[]
  const uniq = (list: any[]) => [...new Set(list.filter(Boolean))] as string[]
  const [users, transfers, names, open, escalated] = await Promise.all([
    rows.length ? db.from("users").select("id, first_name, last_name, email").in("id", uniq(rows.map((r) => r.user_id))) : { data: [], error: null },
    rows.length ? db.from("transactions").select("transaction_id, status, send_amount, send_currency, created_at").in("transaction_id", uniq(rows.map((r) => r.transaction_id))) : { data: [], error: null },
    staffNames(db, rows.flatMap((r) => [r.escalated_by, r.cleared_by])),
    db.from("compliance_alerts").select("id", { count: "exact", head: true }).eq("status", "open"),
    db.from("compliance_alerts").select("id", { count: "exact", head: true }).eq("status", "escalated"),
  ])
  check(users.error)
  check(transfers.error)
  const user = new Map((users.data || []).map((u: any) => [u.id, u]))
  const transfer = new Map((transfers.data || []).map((x: any) => [x.transaction_id, x]))
  return {
    available: true,
    counts: { open: open.count ?? 0, escalated: escalated.count ?? 0 },
    alerts: rows.map((r) => ({
      ...r,
      user: user.get(r.user_id) ?? null,
      transfer: transfer.get(r.transaction_id) ?? null,
      escalated_by_name: names[r.escalated_by] ?? null,
      cleared_by_name: names[r.cleared_by] ?? null,
    })),
  }
})
