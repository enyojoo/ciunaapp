import { marketplaceRoute } from "@/lib/marketplace/http"
import { MarketplaceError } from "@/lib/marketplace/service"
import { MerchantError } from "@/lib/merchant/errors"
import { chatState, loadCustomerOrder } from "@/lib/merchant/messages"
import { LIMITS, rateLimit } from "@/lib/rate-limit"
import { chatPhotosEnabled, uploadChatPhoto } from "@/lib/order-attachments"

export const dynamic = "force-dynamic"

async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof MerchantError) throw new MarketplaceError(e.code, e.status)
    throw e
  }
}

/** { enabled }: whether photos can be added to this order's chat. */
export const GET = marketplaceRoute((_request, ctx, user) =>
  guarded(async () => {
    await loadCustomerOrder(user.id, ctx.params.id)
    return { enabled: await chatPhotosEnabled() }
  }),
)

/** Upload one photo (JSON { imageBase64, mimeType }). Returns { id } to send with the message. */
export const POST = marketplaceRoute((request, ctx, user) =>
  guarded(async () => {
    const order = await loadCustomerOrder(user.id, ctx.params.id)
    if (chatState(order).closed) throw new MarketplaceError("CHAT_CLOSED", 409)
    if (!(await rateLimit(`chat-photo:${user.id}`, LIMITS.support.limit, LIMITS.support.windowSeconds))) throw new MarketplaceError("RATE_LIMITED", 429)
    const { imageBase64, mimeType } = (await request.json().catch(() => ({}))) as { imageBase64?: string; mimeType?: string }
    if (typeof imageBase64 !== "string" || !imageBase64 || imageBase64.length > 12_000_000) throw new MarketplaceError("ATTACHMENT_TOO_LARGE", 400)
    return uploadChatPhoto(user.id, order.id, new File([Buffer.from(imageBase64, "base64")], "photo", { type: String(mimeType || "") }))
  }),
)
