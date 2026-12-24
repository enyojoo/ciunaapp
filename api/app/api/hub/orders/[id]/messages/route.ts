import { marketplaceRoute } from "@/lib/marketplace/http"
import { MarketplaceError } from "@/lib/marketplace/service"
import { MerchantError } from "@/lib/merchant/errors"
import { loadCustomerOrder, parseAfter, sendMessage, tableExists, threadFor } from "@/lib/merchant/messages"
import { parseAttachmentIds } from "@/lib/support-attachments"
import { assertUnsentPhotos, linkChatPhotos, photosForMessages } from "@/lib/order-attachments"

async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof MerchantError) throw new MarketplaceError(e.code, e.status)
    throw e
  }
}

export const GET = marketplaceRoute((request, ctx, user) =>
  guarded(async () => {
    const order = await loadCustomerOrder(user.id, ctx.params.id)
    if (!(await tableExists("order_messages"))) return { messages: [], closed: true, available: false, unavailable: true }
    return threadFor(order, parseAfter(new URL(request.url).searchParams.get("after")))
  }),
)

export const POST = marketplaceRoute((request, ctx, user) =>
  guarded(async () => {
    const order = await loadCustomerOrder(user.id, ctx.params.id)
    if (!(await tableExists("order_messages"))) throw new MarketplaceError("CHAT_UNAVAILABLE", 409)
    const body = await request.json()
    const ids = parseAttachmentIds(body?.attachmentIds)
    await assertUnsentPhotos(user.id, order.id, ids)
    const message = await sendMessage(order.id, "customer", user.id, body?.body, body?.language)
    await linkChatPhotos(user.id, order.id, message.id, ids)
    return { message: ids.length ? { ...message, photos: (await photosForMessages([message.id]))[message.id] } : message }
  }),
)
