import { useEffect, useMemo, useState } from "react"
import { StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { EmptyState } from "@/components/empty-state"
import { Segmented } from "@/components/ui/segmented"
import { LoadError } from "@/components/load-error"
import { RowSkeleton } from "@/components/list-rows"
import { ScreenScroll } from "@/components/screen"
import { SupportStatusBadge } from "@/components/support-status"
import { AppText } from "@/components/ui/app-text"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import type { SupportRequestRow } from "@/app/support/requests"
import { useAuth } from "@/lib/auth-context"
import { inboxTime, useInboxThreads } from "@/lib/inbox"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { authJson } from "@/lib/social-api"
import { routeForNotification } from "@/lib/push-registration"
import { colors, radius, space } from "@/lib/theme"
import { useCachedQuery } from "@/lib/use-cached-query"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"

type Tab = "chats" | "notifications" | "support"
type Note = { id: number; title: string; body: string; data: Record<string, unknown>; created_at: string; read_at: string | null }

/** A round monogram on a soft tint; the name is the identity, so no photo is needed. */
function Monogram({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || "")
    .join("")
    .toUpperCase()
  return (
    <View style={styles.monogram}>
      <AppText variant="label">{initials || "•"}</AppText>
    </View>
  )
}

function UnreadDot() {
  return <View style={styles.dot} accessibilityLabel="Unread" />
}

/**
 * Inbox: order chats with sellers and support requests in one place. Notifications (a copy of each push) is the middle segment. Unread chats and replies show on the tab and on the row.
 */
export default function InboxScreen() {
  const { t, i18n } = useTranslation("app")
  const router = useRouter()
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>("chats")

  const chats = useInboxThreads()
  const support = useCachedQuery<SupportRequestRow[]>(
    user ? `ciuna_support_requests_${user.id}` : null,
    async () => (await authJson<{ requests: SupportRequestRow[] }>("/api/support/requests")).requests,
    { ttlMs: 60_000 },
  )
  const notes = useCachedQuery<{ notifications: Note[]; unread: number }>(
    user ? `ciuna_notifications_${user.id}` : null,
    () => authJson<{ notifications: Note[]; unread: number }>("/api/notifications"),
    { ttlMs: 30_000 },
  )
  // Opening the list clears the dots once; the rows keep their dot until the next visit.
  const unreadNotes = notes.data?.unread || 0
  useEffect(() => {
    if (tab !== "notifications" || !unreadNotes) return
    const timer = setTimeout(() => void authJson("/api/notifications/read", { method: "POST", body: {} }).catch(() => undefined), 1500)
    return () => clearTimeout(timer)
  }, [tab, unreadNotes])
  useFocusRevalidate(() => {
    void notes.revalidate()
    void chats.revalidate()
    void support.revalidate()
  })

  const lang = i18n.language || "en"
  const active = tab === "chats" ? chats : tab === "notifications" ? notes : support
  const empty = useMemo(
    () => (tab === "chats" ? (chats.data || []).length === 0 : tab === "notifications" ? (notes.data?.notifications || []).length === 0 : (support.data || []).length === 0),
    [tab, chats.data, notes.data, support.data],
  )
  const startOfToday = new Date().setHours(0, 0, 0, 0)
  const today = (notes.data?.notifications || []).filter((n) => new Date(n.created_at).getTime() >= startOfToday)
  const earlier = (notes.data?.notifications || []).filter((n) => new Date(n.created_at).getTime() < startOfToday)
  const noteRows = (list: Note[]) => (
    <ListGroup>
      {list.map((n) => (
        <ListRow
          key={n.id}
          title={n.title}
          subtitle={n.body}
          value={inboxTime(n.created_at, lang)}
          trailing={!n.read_at ? <UnreadDot /> : undefined}
          onPress={() => {
            const to = routeForNotification(n.data)
            if (to) router.push(to as never)
          }}
        />
      ))}
    </ListGroup>
  )

  return (
    <ScreenScroll contentStyle={NARROW_COLUMN} collapsingTitle={t("inbox.title", { defaultValue: "Inbox" })}>
      <AppText variant="largeTitle" accessibilityRole="header" style={styles.title}>
        {t("inbox.title", { defaultValue: "Inbox" })}
      </AppText>
      <View style={styles.chips}>
        <Segmented<Tab>
          options={[
            { id: "chats", label: t("inbox.chats", { defaultValue: "Chats" }) },
            { id: "notifications", label: t("inbox.notifications", { defaultValue: "Notifications" }) },
            { id: "support", label: t("inbox.support", { defaultValue: "Support" }) },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {active.loading && !active.data ? (
        <View style={styles.skeletons}>
          <RowSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </View>
      ) : active.error && !active.data ? (
        <LoadError onRetry={() => void active.revalidate()} />
      ) : empty ? (
        tab === "chats" ? (
          <EmptyState glyph="chat"
            title={t("inbox.noChatsTitle", { defaultValue: "No chats yet" })}
            body={t("inbox.noChatsBody", { defaultValue: "Messages from sellers about your paid orders appear here." })}
          />
        ) : tab === "notifications" ? (
          <EmptyState glyph="bell"
            title={t("inbox.noNotificationsTitle", { defaultValue: "No notifications yet" })}
            body={t("inbox.noNotificationsBody", { defaultValue: "Updates about your orders, transfers and requests appear here." })}
          />
        ) : (
          <EmptyState glyph="support"
            title={t("inbox.noSupportTitle", { defaultValue: "No support requests" })}
            body={t("inbox.noSupportBody", { defaultValue: "Ask us anything. Replies appear here." })}
            actionLabel={t("support.req.newRequest", { defaultValue: "New request" })}
            onAction={() => router.push("/support/new" as never)}
          />
        )
      ) : tab === "chats" ? (
        <ListGroup>
          {(chats.data || []).map((c) => {
            const name = c.sellerName || t("inbox.seller", { defaultValue: "Seller" })
            const preview = `${c.lastFrom === "customer" ? `${t("inbox.you", { defaultValue: "You" })}: ` : ""}${c.lastMessage}`
            return (
              <ListRow
                key={c.orderId}
                title={name}
                subtitle={preview}
                leading={<Monogram name={name} />}
                value={inboxTime(c.lastAt, lang)}
                trailing={c.unread > 0 ? <UnreadDot /> : undefined}
                accessibilityLabel={`${name}. ${preview}`}
                onPress={() => router.push({ pathname: "/orders/[id]/chat", params: { id: c.orderId } } as never)}
              />
            )
          })}
        </ListGroup>
      ) : tab === "notifications" ? (
        <View style={styles.skeletons}>
          {today.length ? <AppText variant="label">{t("inbox.today", { defaultValue: "Today" })}</AppText> : null}
          {today.length ? noteRows(today) : null}
          {earlier.length ? <AppText variant="label">{t("inbox.earlier", { defaultValue: "Earlier" })}</AppText> : null}
          {earlier.length ? noteRows(earlier) : null}
        </View>
      ) : (
        <ListGroup>
          {(support.data || []).map((r) => (
            <ListRow
              key={r.id}
              title={r.subject}
              subtitle={r.last_message_preview || undefined}
              value={inboxTime(r.last_message_at, lang)}
              trailing={r.customer_unread > 0 ? <UnreadDot /> : <SupportStatusBadge status={r.status} />}
              onPress={() => router.push({ pathname: "/support/[id]", params: { id: r.id } } as never)}
            />
          ))}
        </ListGroup>
      )}
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  title: { marginTop: space.sm, marginBottom: space.md },
  chips: { marginBottom: space.lg },
  skeletons: { gap: space.md },
  monogram: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.primaryTint, alignItems: "center", justifyContent: "center" },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
})
