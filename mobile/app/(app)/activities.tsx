import { ActivityDetailSheet } from "@/components/activity-detail-sheet"
import { OrderDetail } from "@/components/order-detail"
import { WIDE_MIN_WIDTH } from "@/lib/layout-metrics"
import { useMemo, useState } from "react"
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native"
import { AppTextInput } from "@/components/app-text-input"
import { useInputFocusRing } from "@/lib/focused-input-box"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import {
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react-native"
import { resolveTransactionListLine, transactionListLineIconKind } from "@ciuna/shared"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { Screen } from "@/components/screen"
import { StatusChip } from "@/components/status-chip"
import { fetchWithAuth } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { formatMoney } from "@/lib/money"
import {
  activityKind,
  activityKindLabelKey,
  type FilterChip,
  formatDateTimeLine,
  groupByDay,
  isReferralPayout,
  matchesFilterChip,
  matchesSearch,
  needsAction,
  transactionTitle as counterparty,
} from "@/lib/transactions"
import { useCachedQuery } from "@/lib/use-cached-query"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useTabContentPadding } from "@/lib/use-tab-content-padding"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { TX_TTL_MS, useTransactions } from "@/lib/use-transactions"
import { useChatUnread } from "@/lib/order-chat"
import { OrdersDesktop } from "@/components/activity-desktop"
import { ActivityPhone } from "@/components/activity-phone"
import { useResponsiveLayout } from "@/lib/responsive-layout"
import { colors, radius, space, textStyles, type as typeSize } from "@/lib/theme"
import type { CombinedTransaction } from "@/lib/types"

type Volume = { amount: number; currency: string }

async function fetchVolume(): Promise<Volume | null> {
  const res = await fetchWithAuth("/api/user/completed-volume")
  if (!res.ok) throw new Error("Failed to load completed volume")
  const data = (await res.json()) as { volume?: number; baseCurrency?: string }
  if (data.volume == null || !data.baseCurrency) return null
  return { amount: data.volume, currency: data.baseCurrency }
}

function RowIcon({ tx }: { tx: CombinedTransaction }) {
  const line = resolveTransactionListLine(
    { type: tx.type, transaction_source: tx.transaction_source, reference: tx.reference },
    tx.hub_product_category,
    tx.hub_snapshot,
    tx.marketplace_order?.line,
  )
  const kind = transactionListLineIconKind(line)
  if (kind === "referral") return <ArrowDownLeft size={18} color={colors.success} />
  if (kind === "hub_food") return <UtensilsCrossed size={18} color={colors.primary} />
  if (kind === "experts") return <Sparkles size={18} color={colors.primary} />
  if (kind === "hub_mart") return <ShoppingBag size={18} color={colors.primary} />
  return <ArrowUpRight size={18} color={colors.primary} />
}

const CHIPS: { id: FilterChip; label: string }[] = [
  { id: "all", label: "orders.chipAll" },
  { id: "send", label: "orders.chipSend" },
  { id: "hub", label: "orders.chipHub" },
  { id: "bookings", label: "orders.chipBookings" },
  { id: "referral", label: "orders.chipPayout" },
]

/** Phone chips follow the design: All, Send, Food, Mart, Experts; Payouts only appears when the account has one. */
const PHONE_CHIPS: { id: FilterChip; label: string }[] = [
  { id: "all", label: "orders.chipAll" },
  { id: "send", label: "orders.chipSend" },
  { id: "food", label: "orders.badgeFood" },
  { id: "mart", label: "orders.badgeMart" },
  { id: "bookings", label: "orders.chipBookings" },
]

export default function TransactionsScreen() {
  const { t, i18n } = useTranslation("app")
  const locale = i18n.resolvedLanguage || i18n.language || "en"
  const router = useRouter()
  const { isWeb, mode, width } = useResponsiveLayout()
  const desktop = isWeb && mode === "desktop"
  // Tablets and desktops keep the list on screen and open a record beside it; a phone opens it full width.
  const split = width >= WIDE_MIN_WIDTH
  const { open } = useLocalSearchParams<{ open?: string }>()
  const openId = split && open ? String(open).toLowerCase() : undefined
  const { user } = useAuth()
  const chat = useChatUnread(null, Boolean(user))
  const [chip, setChip] = useState<FilterChip>("all")
  const [query, setQuery] = useState("")
  const searchFocus = useInputFocusRing()
  const tabContentPadding = useTabContentPadding()

  // The spend total only shows on the desktop web table. On the phone it summed every currency into one figure, so
  // the list leads instead (the per-currency spending view comes later).
  const volKey = user && desktop ? `ciuna_completed_volume_${user.id}` : null
  const tx = useTransactions(user?.id)
  const vol = useCachedQuery<Volume | null>(volKey, fetchVolume, { ttlMs: TX_TTL_MS })

  const rows = tx.data || []
  const volume = vol.data ?? null
  const loading = tx.loading
  const refreshing = tx.refreshing || vol.refreshing

  const revalidateAll = () => {
    tx.revalidate()
    vol.revalidate()
  }
  useFocusRevalidate(revalidateAll)
  useRevalidateOnForeground(revalidateAll)

  const refreshAll = () => {
    tx.refresh()
    vol.refresh()
  }

  const completedCount = useMemo(
    () => rows.filter((r) => r.status === "completed" || r.status === "deposited").length,
    [rows],
  )

  const filtered = useMemo(
    () => rows.filter((r) => matchesFilterChip(r, chip) && matchesSearch(r, query)),
    [rows, chip, query],
  )
  const groups = useMemo(() => groupByDay(filtered, t, locale), [filtered, t, locale])

  const openRow = (x: CombinedTransaction) => {
    const id = String(x.transaction_id).toLowerCase()
    if (split) router.setParams({ open: id })
    else router.push(`/orders/${id}` as never)
  }

  if (desktop) {
    const kindLabel = (x: CombinedTransaction) => t(activityKindLabelKey(activityKind(x)))
    return (
      <Screen>
        <OrdersDesktop
          chips={CHIPS}
          chip={chip}
          onChip={setChip}
          query={query}
          onQuery={setQuery}
          groups={groups}
          total={rows.length}
          loading={loading}
          error={Boolean(tx.error)}
          offline={Boolean(tx.error) && rows.length > 0}
          volume={volume ? formatMoney(volume.amount, volume.currency) : "—"}
          completed={completedCount}
          locale={locale}
          onRetry={revalidateAll}
          onOpen={openRow}
          selectedId={openId}
          onSupport={() => router.push("/support" as never)}
          onClear={() => {
            setQuery("")
            setChip("all")
          }}
          nameOf={(x) => counterparty(x, t)}
          lineOf={kindLabel}
          icon={(x) => <RowIcon tx={x} />}
          unread={(x) => Boolean(x.marketplace_order && chat.byOrder[x.marketplace_order.id] > 0)}
        />
        {openId ? <ActivityDetailSheet id={openId} onClose={() => router.setParams({ open: undefined })} /> : null}
      </Screen>
    )
  }

  const needs = filtered.filter((x) => needsAction(x))
  const phoneGroups = groupByDay(filtered.filter((x) => !needsAction(x)), t, locale)
  const phoneChips = rows.some((r) => isReferralPayout(r)) ? [...PHONE_CHIPS, { id: "referral" as FilterChip, label: "orders.chipPayout" }] : PHONE_CHIPS

  // The pane is never empty: until a row is picked it shows the first one.
  const first = needs[0] ?? phoneGroups[0]?.rows[0]
  const shownId = split ? (openId ?? (first ? String(first.transaction_id).toLowerCase() : undefined)) : undefined
  const list = (
    <ActivityPhone
      chips={phoneChips}
      chip={chip}
      onChip={setChip}
      query={query}
      onQuery={setQuery}
      needs={needs}
      groups={phoneGroups}
      total={rows.length}
      loading={loading}
      error={Boolean(tx.error)}
      refreshing={refreshing}
      onRefresh={refreshAll}
      onRetry={revalidateAll}
      locale={locale}
      onOpen={openRow}
      unread={(x) => Boolean(x.marketplace_order && chat.byOrder[x.marketplace_order.id] > 0)}
      bottomPadding={tabContentPadding}
      selectedId={shownId}
    />
  )

  return (
    <Screen>
      {split && rows.length > 0 ? (
        <View style={styles.split}>
          <View style={[styles.splitList, { width: width >= 1024 ? 360 : 320 }]}>{list}</View>
          <View style={styles.splitPane}>{shownId ? <OrderDetail key={shownId} id={shownId} embedded /> : null}</View>
        </View>
      ) : (
        list
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  split: { flex: 1, flexDirection: "row" },
  splitList: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.border },
  splitPane: { flex: 1, minWidth: 0 },
  orderTrail: { flexDirection: "row", alignItems: "center", gap: 6 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  title: {
    ...textStyles.largeTitle,
    paddingHorizontal: space.gutter,
    paddingTop: 8,
    paddingBottom: 12,
    color: colors.text,
  },
  searchBox: {
    marginHorizontal: 20,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, fontSize: typeSize.body, color: colors.text, paddingVertical: 10 },
  chipRow: { flexGrow: 0, marginBottom: 8 },
  chipRowContent: { paddingHorizontal: 20, gap: 8 },
  chip: {
    minHeight: 34,
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  kind: { fontSize: typeSize.caption, fontWeight: "700", color: colors.text },
  metaLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  modeChip: { borderRadius: radius.pill, backgroundColor: colors.neutralSurface, paddingHorizontal: 8, paddingVertical: 2 },
  modeChipText: { fontSize: typeSize.caption, fontWeight: "600", color: colors.neutralText },
  chipText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.muted },
  chipTextActive: { color: colors.onPrimary },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  skeletonRow: { height: 64, backgroundColor: colors.paper, borderColor: colors.paper },
  offline: { fontSize: typeSize.caption, color: colors.muted, textAlign: "center", marginBottom: 8 },
  group: { marginBottom: 8 },
  groupHeading: {
    marginTop: 12,
    marginBottom: 4,
    fontSize: typeSize.caption,
    fontWeight: "700",
    color: colors.muted,
    textTransform: "uppercase",
  },
  row: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingVertical: 12,
  },
  rowIcon: {
    width: 40,
    height: 40,
    marginRight: 12,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  rowMeta: { flexShrink: 1, fontSize: typeSize.caption, color: colors.muted },
  rowTrail: { alignItems: "flex-end", gap: 4 },
  rowAmount: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
})
