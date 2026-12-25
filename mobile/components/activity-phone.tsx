import { useState, type ReactNode } from "react"
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { designColors } from "@ciuna/shared/design"
import { resolveTransactionListLine, transactionListLineIconKind } from "@ciuna/shared"
import { AppTextInput } from "@/components/app-text-input"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { AppText } from "@/components/ui/app-text"
import { Button } from "@/components/ui/button"
import { ChipRow } from "@/components/ui/chip"
import { DesignIcon } from "@/components/ui/icon"
import type { DesignIconName } from "@/components/ui/design-icon-paths"
import { IconButton } from "@/components/ui/icon-button"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { PressableScale } from "@/components/ui/pressable-scale"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCountdown } from "@/lib/countdown"
import { shortName } from "@/lib/short-name"
import { formatMoney } from "@/lib/money"
import { effectiveStatus, statusLabel, statusTone, transactionTitle, activityKind, activityKindLabelKey, formatDateTimeLine, isReferralPayout, type FilterChip, type TransactionGroup } from "@/lib/transactions"
import type { CombinedTransaction } from "@/lib/types"
import { useCountdown } from "@/lib/use-countdown"
import { colors, radius, space, textStyles } from "@/lib/theme"

type Kind = ReturnType<typeof activityKind>

const LINE: Record<Kind, { bg: string; fg: string; icon: DesignIconName }> = {
  send: { bg: designColors.lineSend, fg: designColors.lineSendText, icon: "send" },
  referral: { bg: designColors.lineSend, fg: designColors.lineSendText, icon: "gift" },
  hub_food: { bg: designColors.lineFood, fg: designColors.lineFoodText, icon: "food" },
  hub_mart: { bg: designColors.lineMart, fg: designColors.lineMartText, icon: "bag" },
  experts: { bg: designColors.lineExperts, fg: designColors.lineExpertsText, icon: "expert" },
}

const TONE_COLOR: Record<ReturnType<typeof statusTone>, string> = {
  pending: colors.warningText,
  processing: colors.warningText,
  completed: colors.successText,
  failed: colors.dangerText,
  cancelled: colors.neutralText,
  refunded: colors.neutralText,
}

export function LineIcon({ kind }: { kind: Kind }) {
  const l = LINE[kind]
  return (
    <View style={[styles.lineIcon, { backgroundColor: l.bg }]}>
      <DesignIcon name={l.icon} size={20} color={l.fg} />
    </View>
  )
}

/** Who and what the row is about, the way the design words it: "Pay Ada Obi" / "Pay Samarkand Kitchen". */
function payName(tx: CombinedTransaction, t: (k: string, o?: Record<string, unknown>) => string): string {
  return shortName(tx.recipient?.full_name) || transactionTitle(tx, t as never)
}

function Expires({ iso }: { iso?: string | null }) {
  const { t } = useTranslation("app")
  const left = useCountdown(iso)
  if (left == null || left <= 0) return null
  return (
    <AppText variant="meta" tone="muted" numeric>
      {t("activity.expiresIn", { time: formatCountdown(left), defaultValue: "Expires in {{time}}" })}
    </AppText>
  )
}

/** The line under a row's title. `withTime` is off where the time has its own column. */
export function activitySubtitle(tx: CombinedTransaction, t: (k: string) => string, locale: string, withTime = true): string {
  const kind = t(activityKindLabelKey(activityKind(tx)))
  if (activityKind(tx) === "send" && tx.receive_currency && tx.receive_amount != null) return `${kind} · ${formatMoney(tx.receive_amount, tx.receive_currency)}`
  const o = tx.marketplace_order
  // A booking says when the session is, in the buyer's own zone, not when it was ordered.
  if (activityKind(tx) === "experts" && o?.booking_start) {
    const d = new Date(o.booking_start)
    const when = `${d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" })}, ${d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false })}`
    return `${kind} · ${when}`
  }
  return withTime ? `${kind} · ${formatDateTimeLine(tx.created_at, locale)}` : kind
}

/** Phone Activity from `MobileActivity`: large title with search, chips, a pinned Needs action group, then rows by day. */
export function ActivityPhone({
  chips,
  chip,
  onChip,
  query,
  onQuery,
  needs,
  groups,
  total,
  loading,
  error,
  refreshing,
  onRefresh,
  onRetry,
  locale,
  onOpen,
  unread,
  bottomPadding,
  selectedId,
}: {
  chips: { id: FilterChip; label: string }[]
  chip: FilterChip
  onChip: (c: FilterChip) => void
  query: string
  onQuery: (q: string) => void
  needs: CombinedTransaction[]
  groups: TransactionGroup[]
  total: number
  loading: boolean
  error: boolean
  refreshing: boolean
  onRefresh: () => void
  onRetry: () => void
  locale: string
  onOpen: (tx: CombinedTransaction) => void
  unread: (tx: CombinedTransaction) => boolean
  bottomPadding: number
  /** Tablet: the row whose detail is open in the pane. */
  selectedId?: string
}) {
  const { t } = useTranslation("app")
  const [searching, setSearching] = useState(false)
  const [showAllNeeds, setShowAllNeeds] = useState(false)
  const shown = needs.length + groups.reduce((n, g) => n + g.rows.length, 0)

  const toggleSearch = () => {
    if (searching) onQuery("")
    setSearching((v) => !v)
  }

  const trail = (tx: CombinedTransaction): ReactNode => {
    const tone = statusTone(effectiveStatus(tx))
    const amount = isReferralPayout(tx) ? tx.send_amount : (tx.send_amount ?? tx.total_amount)
    return (
      <View style={styles.trail}>
        <AppText variant="bodyStrong" numberOfLines={1} numeric>
          {isReferralPayout(tx) ? "+" : ""}
          {formatMoney(amount, tx.send_currency)}
        </AppText>
        <View style={styles.statusLine}>
          {unread(tx) ? <View style={styles.dot} /> : null}
          <AppText variant="meta" style={{ color: TONE_COLOR[tone] }}>
            {statusLabel(t, effectiveStatus(tx))}
          </AppText>
        </View>
      </View>
    )
  }

  const [collapsed, setCollapsed] = useState(false)

  return (
    <View style={styles.root}>
      <View style={[styles.head, collapsed && styles.headCollapsed]}>
        <AppText variant={collapsed ? "headline" : "largeTitle"} style={styles.title} accessibilityRole="header">
          {t("transactions.title", { defaultValue: "Activity" })}
        </AppText>
        <IconButton label={t("activity.search", { defaultValue: "Search" })} onPress={toggleSearch} size={40}>
          <DesignIcon name={searching ? "x" : "search"} size={20} color={colors.text} />
        </IconButton>
      </View>

      {searching ? (
        <View style={styles.searchWrap}>
          <AppTextInput
            value={query}
            onChangeText={onQuery}
            autoFocus
            placeholder={t("orders.searchPlaceholder", { defaultValue: "Search activity..." })}
            placeholderTextColor={colors.subtle}
            style={styles.searchInput}
          />
        </View>
      ) : null}

      <View style={styles.chips}>
        <ChipRow options={chips.map((c) => ({ id: c.id, label: t(c.label) }))} value={chip} onChange={onChip} />
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
        // The large title shrinks once the list moves. Two thresholds, so the height change cannot make it flicker.
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y
          setCollapsed((cur) => (cur ? y > 4 : y > 40))
        }}
        scrollEventThrottle={16}
      >
        {loading && total === 0 ? (
          <ListGroup>
            {[0, 1, 2, 3, 4].map((i) => (
              <ListRow key={i} title=" " leading={<Skeleton width={40} height={40} rounded={12} />} trailing={<Skeleton width={72} height={32} />} />
            ))}
          </ListGroup>
        ) : null}

        {!loading && error && total === 0 ? <LoadError onRetry={onRetry} /> : null}
        {!loading && error && total > 0 ? (
          <AppText variant="meta" tone="muted" style={styles.offline}>
            {t("transactions.offline", { defaultValue: "Showing your saved activity. Pull down to refresh when you are back online." })}
          </AppText>
        ) : null}
        {!loading && !error && total === 0 ? (
          <EmptyState art="orders" title={t("transactions.empty", { defaultValue: "No orders found" })} body={t("transactions.emptyHint", { defaultValue: "Start by sending your first transfer" })} />
        ) : null}
        {!loading && total > 0 && shown === 0 ? (
          <EmptyState art="search" title={t("transactions.noSearchResults", { defaultValue: "No orders match your search" })} body={t("transactions.adjustSearch", { defaultValue: "Try adjusting your search terms" })} />
        ) : null}

        {needs.length > 0 ? (
          <ListGroup title={t("activity.needsAction", { defaultValue: "Needs action" })}>
            {(showAllNeeds ? needs : needs.slice(0, 3)).map((tx) => (
              <View key={tx.transaction_id || tx.id} style={styles.needRow}>
                <PressableScale onPress={() => onOpen(tx)} scaleTo={0.99} accessibilityRole="button" style={styles.needTap}>
                  <DesignIcon name="clock" size={20} color={colors.primaryText} />
                  <View style={styles.needMain}>
                    <AppText variant="bodyStrong">
                      {t("activity.pay", { name: payName(tx, t as never), defaultValue: "Pay {{name}}" })}
                    </AppText>
                    {tx.payment_expires_at ? <Expires iso={tx.payment_expires_at} /> : <AppText variant="meta" tone="muted" numeric>{formatMoney(tx.total_amount ?? tx.send_amount, tx.send_currency)}</AppText>}
                  </View>
                </PressableScale>
                <Button size="sm" fullWidth={false} label={t("activity.payCta", { defaultValue: "Pay" })} onPress={() => onOpen(tx)} />
              </View>
            ))}
            {needs.length > 3 && !showAllNeeds ? (
              <ListRow title={t("activity.showMore", { count: needs.length - 3, defaultValue: "Show {{count}} more" })} onPress={() => setShowAllNeeds(true)} chevron={false} />
            ) : null}
          </ListGroup>
        ) : null}

        {groups.map((g) => (
          <ListGroup key={g.heading} title={g.heading}>
            {g.rows.map((tx) => (
              <ListRow
                key={tx.transaction_id || tx.id}
                leading={<LineIcon kind={activityKind(tx)} />}
                title={transactionTitle(tx, t as never)}
                subtitle={activitySubtitle(tx, t as never, locale)}
                trailing={trail(tx)}
                onPress={() => onOpen(tx)}
                chevron={false}
                selected={Boolean(selectedId) && String(tx.transaction_id).toLowerCase() === selectedId}
              />
            ))}
          </ListGroup>
        ))}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  headCollapsed: { paddingTop: 0, paddingBottom: 0 },
  root: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 8 },
  title: { color: colors.text },
  searchWrap: { marginHorizontal: space.gutter, marginBottom: 8, minHeight: 44, borderRadius: radius.row, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 12, justifyContent: "center" },
  searchInput: { ...textStyles.body, color: colors.text, paddingVertical: 10 },
  chips: { flexGrow: 0, flexShrink: 0 },
  list: { flex: 1 },
  listContent: { paddingHorizontal: space.gutter, paddingTop: 8, gap: space.lg },
  offline: { textAlign: "center" },
  lineIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  trail: { alignItems: "flex-end", gap: 2, maxWidth: 140 },
  statusLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  needRow: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12, backgroundColor: colors.primaryTint },
  needTap: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.md },
  needMain: { flex: 1, minWidth: 0, gap: 2 },
})
