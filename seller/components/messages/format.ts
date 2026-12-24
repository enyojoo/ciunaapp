export type SellerOrderStatus = "new" | "accepted" | "preparing" | "completed" | "cancelled"
export interface Thread {
  orderId: string
  publicId: string
  customerName: string | null
  lastMessage: string
  lastFrom: "customer" | "merchant"
  lastAt: string
  unread: number
  status: SellerOrderStatus
  closed: boolean
}
export interface ChatMessage { id: number; senderKind: "customer" | "merchant"; body: string; language: string; createdAt: string; readAt: string | null; photos?: { id: string; url: string }[] }
export interface ThreadResponse {
  messages: ChatMessage[]
  closed: boolean
  available: boolean
  order: { id: string; publicId: string; customerName: string | null; status: SellerOrderStatus }
}

export const MAX_BODY = 2000
export interface SavedReply { id: string; title: string; bodies: Record<string, string> }
/** The text for the customer's language, else the store's, else whichever was written first. */
export function replyText(reply: SavedReply, language: string, fallback = "en"): string {
  const lang = language.split("-")[0]
  return reply.bodies[lang] ?? reply.bodies[fallback] ?? Object.values(reply.bodies)[0] ?? ""
}
/** Quick replies that fit where the order is: a new order gets acknowledgements, a preparing one gets timing, a delivery gets "on the way". */
export function quickRepliesFor(status: SellerOrderStatus | undefined, mode?: string | null): string[] {
  const delivery = mode === "delivery" || mode === "delivery_request"
  switch (status) {
    case "new": return ["messages.quick.accepting", "messages.quick.question", "messages.quick.stock"]
    case "accepted":
    case "preparing": return ["messages.quick.ready", "messages.quick.late", ...(delivery ? ["messages.quick.onway"] : []), "messages.quick.stock"]
    case "completed": return ["messages.quick.thanks"]
    default: return ["messages.quick.ready", "messages.quick.stock", "messages.quick.late"]
  }
}

/** The customer wrote last and the chat is still open: this one needs an answer. */
export const needsReply = (t: Pick<Thread, "lastFrom" | "closed" | "status">) => t.lastFrom === "customer" && !t.closed && t.status !== "cancelled"

/** Appends a quick reply to the draft, never past the limit. */
export function insertQuick(draft: string, text: string): string {
  const next = draft.trim() ? `${draft.replace(/\s+$/, "")} ${text}` : text
  return [...next].length > MAX_BODY ? draft : next
}

/** Newest customer message id that still needs a read receipt, or null. */
export function unreadCustomerId(messages: ChatMessage[]): number | null {
  let id: number | null = null
  for (const m of messages) if (m.senderKind === "customer" && !m.readAt) id = m.id
  return id
}

/** "2 min", "1 h", "3 d": how long ago, the short way the design list shows it. */
export function agoShort(iso: string, t: (k: string, v?: Record<string, number>) => string, now = Date.now()): string {
  const m = Math.max(1, Math.round((now - Date.parse(iso)) / 60_000))
  if (m < 60) return t("messages.ago.min", { count: m })
  const h = Math.floor(m / 60)
  return h < 24 ? t("messages.ago.h", { count: h }) : t("messages.ago.d", { count: Math.floor(h / 24) })
}
