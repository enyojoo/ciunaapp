/** Shared pieces of the Office actions on orders (refunds, disputes, bookings). */
import { createServerClient } from "@/lib/supabase"
import { MerchantError, assert, check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"
import { MarketplaceError } from "@/lib/marketplace/service"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isMissingFeature(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return error.code === "PGRST202" || error.code === "42883" || /could not find the function/i.test(String(error.message)) || isMissingSchemaError(error)
}

/** Database error from an Office action: 503 before its SQL is run, 409 with the code the function raised otherwise. */
export function checkAction(error: { code?: string; message: string } | null) {
  if (!error) return
  if (isMissingFeature(error)) throw new MerchantError("FEATURE_NOT_ENABLED", 503)
  const code = error.message.match(/\b[A-Z][A-Z_]{3,}\b/)?.[0]
  if (code) throw new MerchantError(code, 409)
  check(error)
}

/** Keeps a marketplace error's code and status inside an Office (`adminRoute`) handler. */
export async function marketplaceCall<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise
  } catch (e) {
    if (e instanceof MarketplaceError) throw new MerchantError(e.code, e.status, e.details)
    throw e
  }
}

/** An order by id or public id (MK…), for Office routes. */
export async function officeOrder(id: string, db: any = createServerClient()) {
  let q = db.from("marketplace_orders").select("id,public_id,line,merchant_id,user_id,payment_state,fulfillment_state,snapshot")
  q = UUID.test(id) ? q.eq("id", id) : q.eq("public_id", String(id).toUpperCase())
  const { data, error } = await q.maybeSingle()
  check(error)
  assert(data, "ORDER_NOT_FOUND", 404)
  return data as { id: string; public_id: string; line: string; merchant_id: string | null; user_id: string; payment_state: string; fulfillment_state: string; snapshot: any }
}

/** Tell the seller Office changed their order, or that the customer disputed it. A failure never undoes the change. */
export async function tellSeller(order: { id: string; public_id: string; line: string; merchant_id: string | null }, change: "cancelled" | "refunded" | "rescheduled" | "disputed", dedupe: string) {
  if (!order.merchant_id) return
  const n = await createServerClient().rpc("seller_notify", {
    p_merchant: order.merchant_id,
    p_kind: "order_office_update",
    p_payload: { orderId: order.id, publicId: order.public_id, line: order.line, change },
    p_dedupe: `office:${order.id}:${change}:${dedupe}`,
  })
  if (n.error && !isMissingSchemaError(n.error)) console.error("office order alert failed", n.error.message)
}
