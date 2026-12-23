import { adminRoute } from "@/lib/merchant/http"
import { audit } from "@/lib/merchant/audit"
import { officeOrder } from "@/lib/marketplace/office-actions"
import { listMessages, parseAfter, tableExists } from "@/lib/merchant/messages"

export const dynamic = "force-dynamic"

/**
 * Read-only view of an order's chat for disputes and support (orders.manage). Every read is audited; nothing is marked as read.
 * GET ?after=<messageId> -> { available, messages: [{ id, senderKind, body, language, createdAt, readAt }] }
 */
export const GET = adminRoute("orders.manage", async (req, admin, params) => {
  const order = await officeOrder(params.id)
  if (!(await tableExists("order_messages"))) return { available: false, messages: [] }
  const after = parseAfter(new URL(req.url).searchParams.get("after"))
  const messages = await listMessages(order.id, after)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, merchantId: order.merchant_id, action: "order.chat_read", entityType: "marketplace_order", entityId: order.id, details: { publicId: order.public_id, after, count: messages.length } })
  return { available: true, messages }
})
