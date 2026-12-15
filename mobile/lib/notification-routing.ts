import { fetchWithAuth } from "./api"

/** The meeting link in a notification, only if it is a plain https link. */
export function joinUrlFromNotification(data: unknown): string | null {
  const v = (data as { joinUrl?: unknown } | null | undefined)?.joinUrl
  return typeof v === "string" && /^https:\/\/[^\s]{1,500}$/i.test(v) ? v : null
}

/** Sends a reply typed on the lock screen to the seller. Returns whether it was sent. */
export async function sendChatReply(orderId: string, text: string): Promise<boolean> {
  const body = text.trim().slice(0, 2000)
  if (!body || !/^[0-9a-f-]{36}$/i.test(orderId)) return false
  try {
    const res = await fetchWithAuth(`/api/hub/orders/${orderId}/messages`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) })
    return res.ok
  } catch {
    return false
  }
}

/** Where a tapped notification should go, or null to just open the app. */
export function routeForNotification(data: unknown): string | null {
  const d = (data ?? {}) as { type?: unknown; requestId?: unknown; orderId?: unknown; transactionId?: unknown }
  const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v)
  if (d.type === "support" && uuid(d.requestId)) return `/support/${d.requestId}`
  if (d.type === "order" && uuid(d.orderId)) return `/orders/${d.orderId}`
  if (d.type === "chat" && uuid(d.orderId)) return `/orders/${d.orderId}/chat`
  if (d.type === "expert" && typeof (d as { slug?: unknown }).slug === "string" && /^[a-z0-9-]{1,80}$/i.test((d as { slug: string }).slug)) return `/experts/${(d as { slug: string }).slug}`
  if (d.type === "transfer" && typeof d.transactionId === "string" && /^[A-Za-z0-9-]{4,40}$/.test(d.transactionId)) return `/orders/${d.transactionId.toLowerCase()}`
  return null
}
