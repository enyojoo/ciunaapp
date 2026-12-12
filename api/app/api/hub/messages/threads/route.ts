import { marketplaceRoute } from "@/lib/marketplace/http"
import { chatState, preview, tableExists } from "@/lib/merchant/messages"
import { createServerClient } from "@/lib/supabase"

const MAX_ORDERS = 200
const MAX_THREADS = 50

/**
 * The customer's order chats for the Inbox tab: one row per paid order that has at least one message, newest first,
 * with the seller's name, the last message and how many seller messages are still unread. Read-only; it reuses the
 * same order_messages table and chat rules as the order chat itself.
 */
export const GET = marketplaceRoute(async (_request, _ctx, user) => {
  if (!(await tableExists("order_messages"))) return { threads: [], unread: 0, unavailable: true }
  const db = createServerClient()

  const { data: orders, error: ordersError } = await db
    .from("marketplace_orders")
    .select("id, public_id, line, merchant_id, payment_state, fulfillment_state, updated_at")
    .eq("user_id", user.id)
    .not("merchant_id", "is", null)
    .order("updated_at", { ascending: false })
    .limit(MAX_ORDERS)
  if (ordersError) throw new Error("threads failed")
  if (!orders?.length) return { threads: [], unread: 0 }

  const orderIds = orders.map((o: any) => o.id)
  const { data: messages, error: messagesError } = await db
    .from("order_messages")
    .select("id, order_id, sender_kind, body, created_at, read_by_other_at")
    .in("order_id", orderIds)
    .order("id", { ascending: false })
    .limit(2000)
  if (messagesError) throw new Error("threads failed")

  const last = new Map<string, any>()
  const unread = new Map<string, number>()
  for (const m of messages || []) {
    if (!last.has(m.order_id)) last.set(m.order_id, m)
    if (m.sender_kind === "merchant" && !m.read_by_other_at) unread.set(m.order_id, (unread.get(m.order_id) || 0) + 1)
  }

  const withChat = orders.filter((o: any) => last.has(o.id)).slice(0, MAX_THREADS)
  const merchantIds = [...new Set(withChat.map((o: any) => o.merchant_id))]
  const { data: merchants } = merchantIds.length
    ? await db.from("merchants").select("id, display_name").in("id", merchantIds)
    : { data: [] as any[] }
  const names = new Map<string, string>((merchants || []).map((m: any) => [m.id, m.display_name]))

  const threads = withChat
    .map((o: any) => {
      const m = last.get(o.id)
      return {
        orderId: o.id,
        publicId: o.public_id,
        line: o.line,
        sellerName: names.get(o.merchant_id) || null,
        lastMessage: preview(m.body || ""),
        lastFrom: m.sender_kind,
        lastAt: m.created_at,
        unread: unread.get(o.id) || 0,
        closed: chatState(o).closed,
      }
    })
    .sort((a: any, b: any) => (a.lastAt < b.lastAt ? 1 : -1))

  return { threads, unread: threads.reduce((n: number, t: { unread: number }) => n + t.unread, 0) }
})
