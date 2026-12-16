import { marketplaceRoute } from "@/lib/marketplace/http"
import { MarketplaceError, getOrder } from "@/lib/marketplace/service"
import { chatState, sellerFor } from "@/lib/merchant/messages"
import { createServerClient } from "@/lib/supabase"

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
  return { order: { ...order, ...extra } }
})
