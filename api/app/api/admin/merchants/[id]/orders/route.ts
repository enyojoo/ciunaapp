import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { isUuid } from "@/lib/merchant/office"

export const dynamic = "force-dynamic"

/** A merchant's newest orders and bookings (at most 50), and how many there are in all. */
export const GET = adminRoute("merchants.review", async (_req, _admin, params) => {
  assert(isUuid(params.id), "MERCHANT_NOT_FOUND", 404)
  const { data, error, count } = await createServerClient()
    .from("marketplace_orders")
    .select("id,public_id,line,payment_state,fulfillment_state,created_at,snapshot", { count: "exact" })
    .eq("merchant_id", params.id)
    .order("created_at", { ascending: false })
    .limit(50)
  check(error)
  return {
    total: count ?? 0,
    orders: (data || []).map((o: any) => ({
      id: o.id, public_id: o.public_id, line: o.line, payment_state: o.payment_state, fulfillment_state: o.fulfillment_state, created_at: o.created_at,
      amount: o.snapshot?.totals?.total ?? null, currency: o.snapshot?.totals?.payCurrency ?? null,
    })),
  }
})
