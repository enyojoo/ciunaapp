import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { isUuid } from "@/lib/merchant/office"
import { payoutHolds } from "@/lib/office/payout-holds"

/** Payout queue. ?status=requested|approved|paid|rejected|cancelled (default: open ones, oldest first). ?id= opens one payout. */
export const GET = adminRoute("finance.manage", async (req) => {
  const db = createServerClient()
  const sp = new URL(req.url).searchParams
  const status = sp.get("status")
  let q = db.from("payouts").select("id,merchant_id,method_id,currency,amount,fee,net,status,reference,reason,method_snapshot,requested_at,decided_at,paid_at, merchants(display_name,country), merchant_payout_methods(verified)", { count: "exact" })
  const id = sp.get("id")
  if (id) q = q.eq("id", isUuid(id) ? id : "00000000-0000-0000-0000-000000000000")
  else q = status ? q.eq("status", status) : q.in("status", ["requested", "approved"])
  const limit = Math.min(Number(sp.get("limit")) || 50, 200)
  const offset = Math.max(Number(sp.get("offset")) || 0, 0)
  const { data, error, count } = await q.order("requested_at", { ascending: !status || ["requested", "approved"].includes(status) }).range(offset, offset + limit - 1)
  check(error)
  const { available, holds } = await payoutHolds(db, (data || []).map((p: any) => p.id))
  return { payouts: (data || []).map((p: any) => ({ ...p, hold: holds[p.id] ?? null })), total: count ?? 0, holdsAvailable: available }
})
