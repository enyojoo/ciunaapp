import { marketplaceRoute } from "@/lib/marketplace/http"
import { db, check } from "@/lib/marketplace/service"
export const GET = marketplaceRoute(async (request) => {
  let query = db()
    .from("marketplace_orders")
    .select(
      "id,public_id,merchant_id,line,payment_state,fulfillment_state,fulfillment_mode,payment_deadline,owner_team,assigned_to,exception_reason,created_at,updated_at,overdue_at,snapshot,pickup_point_id,pickup_slot_start,pickup_slot_end",
    )
    .order("created_at", { ascending: false })
    .limit(100)
  const queue = request.nextUrl.searchParams.get("queue")
  if (queue === "review")
    query = query
      .eq("payment_state", "awaiting_payment")
      .in(
        "id",
        (await db().from("marketplace_attempts").select("order_id").eq("state", "proof_submitted")).data?.map(
          (a) => a.order_id,
        ) || [],
      )
  if (queue === "acceptance")
    query = query.eq("payment_state", "paid").eq("fulfillment_state", "awaiting_acceptance")
  if (queue === "fulfillment") query = query.in("fulfillment_state", ["accepted", "in_progress"])
  if (queue === "exceptions") query = query.or("exception_reason.not.is.null,payment_state.eq.expired")
  // Also orders with a pending partial refund, whose payment state stays "paid".
  if (queue === "refunds") {
    const pending = (await db().from("marketplace_refunds").select("order_id").eq("state", "pending")).data?.map((r) => r.order_id) || []
    query = pending.length ? query.or(`payment_state.eq.refund_pending,id.in.(${[...new Set(pending)].join(",")})`) : query.eq("payment_state", "refund_pending")
  }
  if (queue === "overdue") query = query.not("overdue_at", "is", null)
  // Way of receiving, and the day of the pickup slot (UTC), for the Office logistics view.
  const mode = request.nextUrl.searchParams.get("mode")
  if (mode && ["pickup", "delivery_request", "delivery", "digital"].includes(mode)) query = query.eq("fulfillment_mode", mode)
  const slotDay = request.nextUrl.searchParams.get("slot_day")
  if (slotDay && /^\d{4}-\d{2}-\d{2}$/.test(slotDay))
    query = query.gte("pickup_slot_start", `${slotDay}T00:00:00Z`).lt("pickup_slot_start", new Date(Date.parse(`${slotDay}T00:00:00Z`) + 86400000).toISOString())
  const line = request.nextUrl.searchParams.get("line")
  if (line && ["food", "mart", "experts"].includes(line)) query = query.eq("line", line)
  const before = request.nextUrl.searchParams.get("before")
  if (before) query = query.lt("created_at", before)
  const [orders, jobs, health] = await Promise.all([
    query,
    db()
      .from("marketplace_jobs")
      .select("id,kind,state,attempts,last_error,updated_at")
      .or("state.eq.failed,last_error.not.is.null")
      .order("updated_at", { ascending: false })
      .limit(50),
    db().from("marketplace_worker_health").select("*").eq("id", "marketplace").maybeSingle(),
  ])
  check(orders.error)
  check(jobs.error)
  check(health.error)
  const sellerIds = [...new Set((orders.data || []).map((o: any) => o.merchant_id).filter(Boolean))]
  const sellers = sellerIds.length ? await db().from("merchants").select("id,display_name").in("id", sellerIds) : { data: [], error: null }
  check(sellers.error)
  const names = new Map((sellers.data || []).map((m: any) => [m.id, m.display_name]))
  return {
    orders: (orders.data || []).map((o: any) => ({ ...o, seller_name: names.get(o.merchant_id) ?? null })),
    jobs: jobs.data,
    health: health.data,
    nextCursor: orders.data?.length === 100 ? orders.data[99].created_at : null,
  }
}, true)
