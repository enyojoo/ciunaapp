import { useMemo, useState } from "react"
import { StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { EmptyState } from "@/components/empty-state"
import { FilterChips } from "@/components/filter-chips"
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
import { colors, radius, space } from "@/lib/theme"
import { useCachedQuery } from "@/lib/use-cached-query"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"

type Tab = "chats" | "support"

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
 * Inbox: order chats with sellers and support requests in one place. A notifications feed will join as a third
 * segment when the API has one. Unread chats and replies show on the tab and on the row.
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
  useFocusRevalidate(() => {
    void chats.revalidate()
    void support.revalidate()
  })

  const lang = i18n.language || "en"
  const active = tab === "chats" ? chats : support
  const empty = useMemo(() => (tab === "chats" ? (chats.data || []).length === 0 : (support.data || []).length === 0), [tab, chats.data, support.data])

  return (
    <ScreenScroll contentStyle={NARROW_COLUMN}>
      <AppText variant="largeTitle" accessibilityRole="header" style={styles.title}>
        {t("inbox.title", { defaultValue: "Inbox" })}
      </AppText>
      <View style={styles.chips}>
        <FilterChips<Tab>
          options={[
            { id: "chats", label: t("inbox.chats", { defaultValue: "Chats" }) },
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
          <EmptyState
            title={t("inbox.noChatsTitle", { defaultValue: "No chats yet" })}
            body={t("inbox.noChatsBody", { defaultValue: "Messages from sellers about your paid orders appear here." })}
          />
        ) : (
          <EmptyState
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
