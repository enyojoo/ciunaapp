import { marketplaceRoute } from "@/lib/marketplace/http"
import { MarketplaceError, getOrder } from "@/lib/marketplace/service"
import { chatState, sellerFor } from "@/lib/merchant/messages"
import { createServerClient } from "@/lib/supabase"

/** The day a ready pickup order is held until, when the store has said how long it keeps orders. */
async function collectUntil(order: { id: string; fulfillment_mode?: string; events?: { kind: string; created_at: string }[] }): Promise<string | null> {
  const ready = order.fulfillment_mode === "pickup" ? order.events?.find((e) => e.kind === "ready") : undefined
  if (!ready) return null
  const db = createServerClient()
  const { data } = await db.from("marketplace_orders").select("merchant_id").eq("id", order.id).maybeSingle()
  const merchantId = (data as { merchant_id?: string } | null)?.merchant_id
  if (!merchantId) return null
  const store = await db.from("merchants").select("pickup_hold_days").eq("id", merchantId).maybeSingle()
  const days = (store.data as { pickup_hold_days?: number | null } | null)?.pickup_hold_days
  return days ? new Date(Date.parse(ready.created_at) + days * 86_400_000).toISOString() : null
}

/**
 * The order, plus (additive, optional) `seller` and `chat` for the customer screens. Both are omitted when the
 * database does not have the columns yet, so installed apps keep working unchanged.
 */
export const GET = marketplaceRoute(async (request, ctx, user) => {
  // The order screen asks this for every activity, including a send. A miss is a transfer, not a broken page, so answer 200.
  const lookup = request.nextUrl.searchParams.get("lookup") === "1"
  let order
  try {
    order = await getOrder(ctx.params.id, user.id)
  } catch (e) {
    if (lookup && e instanceof MarketplaceError && e.status === 404) return { order: null }
    throw e
  }
  const extra: Record<string, unknown> = {}
  try {
    const { data, error } = await createServerClient().from("marketplace_orders").select("merchant_id,payment_state,fulfillment_state,updated_at").eq("id", order.id).maybeSingle()
    if (!error && data) {
      extra.chat = chatState(data as any)
      const seller = await sellerFor(data as any, order.line)
      if (seller) extra.seller = seller
    }
  } catch {
    /* optional fields only */
  }
  try {
    const until = await collectUntil(order as Parameters<typeof collectUntil>[0])
    if (until) extra.collectUntil = until
  } catch {
    /* optional */
  }
  return { order: { ...order, ...extra } }
})
