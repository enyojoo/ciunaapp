import { useChatUnread } from "@/lib/order-chat"
import { useSupportUnread } from "@/lib/support-unread"
import { needsAction } from "@/lib/transactions"
import { useTransactions } from "@/lib/use-transactions"

/** Counts on Activity (orders waiting on the customer) and Inbox (unread), for the phone tab bar and the web sidebar. */
export function useTabBadges(userId: string | undefined, unlocked: boolean): { activity: number; inbox: number } {
  const chat = useChatUnread(null, Boolean(userId))
  const support = useSupportUnread(Boolean(userId))
  const orders = useTransactions(userId && unlocked ? userId : null)
  return { activity: (orders.data ?? []).filter((x) => needsAction(x)).length, inbox: chat.count + support.count }
}
