import { useAuth } from "@/lib/auth-context"
import { authJson } from "@/lib/social-api"
import { useCachedQuery } from "@/lib/use-cached-query"

/** One order chat in the Inbox: a paid order with at least one message. Built by `GET /api/hub/messages/threads`. */
export type InboxThread = {
  orderId: string
  publicId: string
  line: "food" | "mart" | "experts"
  sellerName: string | null
  lastMessage: string
  lastFrom: "customer" | "merchant"
  lastAt: string
  unread: number
  closed: boolean
}

/** Order chats for the signed-in customer, painted from cache first and revalidated in the background. */
export function useInboxThreads() {
  const { user } = useAuth()
  return useCachedQuery<InboxThread[]>(
    user ? `ciuna_inbox_threads_${user.id}` : null,
    async () => (await authJson<{ threads: InboxThread[] }>("/api/hub/messages/threads")).threads || [],
    { ttlMs: 30_000 },
  )
}

/** "12:40" today, "Dec 8" earlier, in the app language. */
export function inboxTime(iso: string, lang: string, now = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  try {
    const same = d.toDateString() === now.toDateString()
    return same
      ? d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleDateString(lang, { month: "short", day: "numeric" })
  } catch {
    return ""
  }
}
