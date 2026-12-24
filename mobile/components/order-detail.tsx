import type { MarketplaceOrder } from "@ciuna/shared"
import { PageSkeleton } from "@/components/page-skeleton"
import { MarketplaceOrderView } from "@/components/marketplace-checkout"
import { OrderChat } from "@/app/orders/[id]/chat"
import { TransferDetail } from "@/components/transfer-detail"
import { LegacyHubDetail } from "@/components/legacy-hub-detail"
import { SbpPaymentPanel } from "@/components/sbp-payment-panel"
import { SbpPaySheet } from "@/components/send/sbp-pay-sheet"
import { useResponsiveLayout } from "@/lib/responsive-layout"
import { chatAvailableFor } from "@/lib/chat-panel"
import { useEffect, useRef, useState } from "react"
import { ActivityIndicator, StyleSheet, Text, View } from "react-native"
import { StatusBar } from "expo-status-bar"
import { useNavigation, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { Icon } from "@/components/ui/icon"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { PrimaryButton } from "@/components/primary-button"
import { ScreenScroll } from "@/components/screen"
import { IconWell, ListRow } from "@/components/ui/list-row"
import { useToast } from "@/components/toast-provider"
import { apiUrl, fetchWithAuth } from "@/lib/api"
import { openInAppBrowser } from "@/lib/in-app-browser"
import { formatMoney } from "@/lib/money"
import { isHubTransaction, isReferralPayout, paymentDeadlineMs, paymentWindowClosed, statusTone } from "@/lib/transactions"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { useTransaction } from "@/lib/use-transaction"
import { Skeleton } from "@/components/ui/skeleton"
import { useOrderLookup } from "@/lib/use-order-lookup"
import { colors, radius, type as typeSize } from "@/lib/theme"
import type { CombinedTransaction } from "@/lib/types"

type HubSnapshot = {
  productTitle?: string
  fundedAmount?: number
  fundedCurrency?: string
  feePercent?: number | null
  items?: { title: string; quantity: number; lineTotal: number }[]
  contactName?: string
  contactPhone?: string
  fulfillmentType?: "online" | "in_person" | "vendor"
  deliveryAddressLine?: string | null
  formAnswers?: Record<string, unknown>
}

function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function hubFeeReceiveAmount(tx: CombinedTransaction, snap?: HubSnapshot): number {
  const productPrice =
    snap?.fundedAmount != null && Number.isFinite(Number(snap.fundedAmount))
      ? Number(snap.fundedAmount)
      : Number(tx.receive_amount) || 0
  const pct =
    snap?.feePercent != null && Number.isFinite(Number(snap.feePercent)) ? Number(snap.feePercent) : null
  if (pct != null && pct > 0 && productPrice > 0) return roundMoney((productPrice * pct) / 100)
  const rate = Number(tx.exchange_rate) || 0
  const hubSend = Number(tx.hub_fee_amount) || 0
  if (rate > 0 && hubSend > 0) return roundMoney(hubSend * rate)
  return 0
}

function LegacyOrderScreen({ id, embedded }: { id: string; embedded?: boolean }) {
  const { t, i18n } = useTranslation("app")
  const locale = i18n.resolvedLanguage || i18n.language || "en"
  const navigation = useNavigation()
  const router = useRouter()
  const { showError } = useToast()
  const { isWeb, mode } = useResponsiveLayout()
  const { data: tx, loading, refreshing, error, revalidate } = useTransaction(id)
  const retriedRef = useRef(false)
  const [retryDone, setRetryDone] = useState(false)

  useEffect(() => {
    if (!error || tx || retriedRef.current || !id) return
    retriedRef.current = true
    void revalidate().finally(() => setRetryDone(true))
  }, [error, tx, id, revalidate])

  const pending = (loading || refreshing) && !tx
  const missing = !pending && !tx && !error
  const loadFailed = !pending && !tx && Boolean(error) && retryDone
  const [payBusy, setPayBusy] = useState(false)
  const [receiptBusy, setReceiptBusy] = useState(false)

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)
  const closedRef = useRef(false)
  useEffect(() => {
    // First open paints from the activity list and skips a fetch. Ask the server to close a window that has already ended.
    if (closedRef.current || !tx || !paymentWindowClosed(tx)) return
    closedRef.current = true
    void revalidate()
  }, [tx, revalidate])

  const referral = tx ? isReferralPayout(tx) : false
  const isHub = tx ? isHubTransaction(tx) : false
  const tone = statusTone(tx?.status)

  // No title — the transaction status/amount is already the big heading in the body; a repeated header title is redundant.
  useEffect(() => {
    // Beside the list the navigator is the tab bar, whose title must stay.
    if (!embedded) navigation.setOptions({ title: "" })
  }, [navigation, embedded])

  if (pending) {
    return (
      <ScreenScroll edges={["left", "right"]}>
        <StatusBar style="dark" />
        <PageSkeleton variant="detail" />
      </ScreenScroll>
    )
  }

  if (loadFailed) {
    return (
      <ScreenScroll edges={["left", "right"]}>
        <StatusBar style="dark" />
        <EmptyState glyph="receipt"
          title={t("txDetail.loadFailed", { defaultValue: "Couldn't load this transfer" })}
          body={t("txDetail.loadFailedHint", { defaultValue: "Check your connection and try again." })}
          actionLabel={t("common.retry", { defaultValue: "Retry" })}
          onAction={() => {
            setRetryDone(false)
            retriedRef.current = false
            void revalidate().finally(() => setRetryDone(true))
          }}
        />
      </ScreenScroll>
    )
  }

  if (missing || !tx) {
    return (
      <ScreenScroll edges={["left", "right"]}>
        <StatusBar style="dark" />
        <EmptyState glyph="receipt" title={t("txDetail.notFound", { defaultValue: "Transaction not found" })} />
      </ScreenScroll>
    )
  }

  const snap = (tx.hub_snapshot as HubSnapshot | null) || undefined
  // The window closed and nobody has paid: show the timed-out transfer, not another pay button.
  // Activity seeds this screen without the deadline, so a missing timestamp still expires from when the send was created.
  const windowClosed = paymentWindowClosed(tx)
  const deadline = paymentDeadlineMs(tx)
  const shown = windowClosed
    ? { ...tx, status: "cancelled", payment_expires_at: tx.payment_expires_at ?? (deadline ? new Date(deadline).toISOString() : null) }
    : tx
  const shownTone = statusTone(shown.status)
  const canPayNow = shown.payment_provider === "yookassa" && shownTone === "pending"
  const showBitbankerPay = shown.payment_provider === "bitbanker" && shownTone === "pending" && !isHub && !referral

  const payNow = async () => {
    setPayBusy(true)
    try {
      await openInAppBrowser(apiUrl(`/pay/${tx.transaction_id.toLowerCase()}`))
      await revalidate()
    } finally {
      setPayBusy(false)
    }
  }

  const viewReceipt = async () => {
    if (!tx.receipt_url) return
    setReceiptBusy(true)
    try {
      const res = await fetchWithAuth(`/api/receipts/documents?path=${encodeURIComponent(tx.receipt_url)}`)
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
      if (!res.ok || !body.url) {
        showError(
          body.error || t("errors.generic", { defaultValue: "Something went wrong. Please try again." }),
        )
        return
      }
      await openInAppBrowser(body.url)
    } finally {
      setReceiptBusy(false)
    }
  }

  const hubFeeRecv = hubFeeReceiveAmount(tx, snap)

  if (!referral && !isHub) {
    return (
      <>
        <StatusBar style="dark" />
        <TransferDetail
          tx={shown}
          locale={locale}
          onChanged={() => void revalidate()}
          paySlot={
            canPayNow || showBitbankerPay ? (
              <View style={styles.payNowWrap}>
                {canPayNow ? <PrimaryButton label={t("hub.checkout.paidOnline", { defaultValue: "Complete payment" })} busy={payBusy} onPress={() => void payNow()} /> : null}
                {showBitbankerPay ? (
                  isWeb && mode === "desktop" ? (
                    <SbpPaymentPanel transactionId={tx.transaction_id} totalRub={Number(tx.total_amount || 0)} expiresAt={tx.payment_expires_at} rateLockedUntil={tx.rate_locked_until} locale={locale} wide />
                  ) : (
                    <MobileBitbankerPayCard transactionId={tx.transaction_id} totalRub={Number(tx.total_amount || 0)} onPaid={() => void revalidate()} />
                  )
                ) : null}
              </View>
            ) : null
          }
          receiptSlot={
            tx.receipt_url ? (
              <ListRow
                title={t("txDetail.receiptUploaded")}
                subtitle={tx.receipt_filename || t("txDetail.receiptFile")}
                leading={<IconWell tone="success">{receiptBusy ? <ActivityIndicator size="small" color={colors.success} /> : <Icon name="fileCheck" size={18} color={colors.success} />}</IconWell>}
                onPress={receiptBusy ? undefined : () => void viewReceipt()}
              />
            ) : tone === "completed" || tone === "refunded" ? (
              <ListRow
                title={t("transferDetail.view")}
                leading={<IconWell tone="success"><Icon name="fileCheck" size={18} color={colors.success} /></IconWell>}
                onPress={() => router.push(`/receipt/transfer/${encodeURIComponent(tx.transaction_id)}` as never)}
              />
            ) : null
          }
        />
      </>
    )
  }

  return (
    <>
      <StatusBar style="dark" />
      <LegacyHubDetail
        tx={tx}
        locale={locale}
        hubFeeAmount={hubFeeRecv}
        payNowSlot={
          canPayNow ? (
            <View style={styles.payNowWrap}>
              <PrimaryButton label={t("hub.checkout.paidOnline", { defaultValue: "Complete payment" })} busy={payBusy} onPress={() => void payNow()} />
            </View>
          ) : null
        }
      />
    </>
  )
}

/** Phone: a waiting SBP request is one card. Complete payment opens the sheet; a wide screen shows the QR inside it. */
function MobileBitbankerPayCard({ transactionId, totalRub, onPaid }: { transactionId: string; totalRub: number; onPaid: () => void }) {
  const { t } = useTranslation("app")
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.bitbankerCard}>
      <Text style={styles.bitbankerTitle}>{t("transferDetail.sbp.title", { defaultValue: "Pay with SBP" })}</Text>
      <Text style={styles.bitbankerAmount}>{formatMoney(totalRub, "RUB")}</Text>
      <Text style={styles.bitbankerHint}>{t("send.sbp.unpaidNote", { defaultValue: "Note: several unpaid requests in a row pause SBP for you." })}</Text>
      <View style={styles.bitbankerBtn}>
        <PrimaryButton label={t("marketplace.paymentHeading", { defaultValue: "Complete payment" })} onPress={() => setOpen(true)} />
      </View>
      <SbpPaySheet
        open={open}
        transactionId={transactionId}
        totalRub={totalRub}
        onClose={() => {
          setOpen(false)
          onPaid()
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  center: { paddingVertical: 80, alignItems: "center" },
  eyebrow: {
    marginTop: 4,
    fontSize: typeSize.caption,
    fontWeight: "700",
    color: colors.muted,
    textTransform: "uppercase",
    textAlign: "center",
  },
  amount: { marginTop: 6, fontSize: typeSize.largeTitle, fontWeight: "700", color: colors.text, textAlign: "center" },
  txIdRow: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  txIdLabel: { fontSize: typeSize.meta, color: colors.muted },
  txIdValue: { flexDirection: "row", alignItems: "center", gap: 6 },
  txIdText: { fontSize: typeSize.meta, fontFamily: "Courier", color: colors.text },
  card: { marginTop: 16 },
  failureBlock: { alignItems: "center", paddingVertical: 8 },
  failureIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.dangerSurface,
    marginBottom: 12,
  },
  failureIconCancelled: { backgroundColor: colors.neutralSurface },
  failureTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.text, textAlign: "center" },
  failureDesc: { marginTop: 6, fontSize: typeSize.body, color: colors.muted, textAlign: "center" },
  failureMeta: { marginTop: 14 },
  failureMetaText: { fontSize: typeSize.meta, color: colors.muted },
  receiptCard: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radius.row,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  receiptIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.successSurface,
  },
  receiptBody: { flex: 1 },
  receiptTitle: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  receiptSub: { marginTop: 2, fontSize: typeSize.caption, color: colors.muted },
  payNowWrap: { marginTop: 16 },
  bitbankerCard: {
    marginTop: 16,
    padding: 16,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    alignItems: "center",
  },
  bitbankerTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
  bitbankerAmount: { marginTop: 8, fontSize: typeSize.title, fontWeight: "700", color: colors.text },
  bitbankerHint: { marginTop: 8, fontSize: typeSize.meta, lineHeight: 18, color: colors.muted, textAlign: "center" },
  bitbankerBtn: { marginTop: 12, alignSelf: "stretch" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 },
  actionHalf: { flexGrow: 1, flexBasis: "45%" },
  summaryCard: {
    marginTop: 24,
    marginBottom: 24,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 16,
  },
  summaryHeading: { fontSize: typeSize.body, fontWeight: "700", color: colors.text, marginBottom: 12 },
  summaryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: 6,
  },
  summaryRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    marginTop: 4,
    paddingTop: 10,
  },
  summaryLabel: { flexShrink: 1, fontSize: typeSize.meta, color: colors.muted },
  summaryValue: {
    flexShrink: 1,
    textAlign: "right",
    fontSize: typeSize.meta,
    fontWeight: "600",
    color: colors.text,
  },
  summaryValueBold: { fontSize: typeSize.body, fontWeight: "700" },
  summaryValueSuccess: { color: colors.success },
  itemsBox: {
    backgroundColor: colors.paper,
    borderRadius: radius.row,
    padding: 10,
    marginVertical: 6,
    gap: 6,
  },
  itemRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  itemText: { flex: 1, fontSize: typeSize.meta, color: colors.muted },
  itemAmount: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
  fulfillmentBox: {
    marginTop: 14,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    padding: 14,
    gap: 8,
  },
  fulfillmentHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  fulfillmentTitle: { fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  fulfillmentRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  fulfillmentText: { flex: 1, fontSize: typeSize.meta, color: colors.neutralText },
  recipientBlock: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  recipientHeading: { fontSize: typeSize.meta, fontWeight: "700", color: colors.text, marginBottom: 6 },
  recipientText: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  recipientMeta: { fontSize: typeSize.meta, color: colors.muted, marginTop: 2 },
  recipientCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    padding: 12,
  },
  recipientAvatarWrap: { position: "relative" },
  recipientFlagBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.paper,
  },
  recipientCardBody: { flex: 1, minWidth: 0 },
  recipientName: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
  recipientAccount: { fontSize: typeSize.caption, fontFamily: "Courier", color: colors.muted },
  split: { flex: 1, flexDirection: "row", gap: 16 },
  splitMain: { flex: 1, minWidth: 0 },
  splitChat: { width: 400, borderLeftWidth: 1, borderLeftColor: colors.border, backgroundColor: colors.surface },
})

/**
 * One order or transfer. `/orders/<id>` shows it as a screen; on tablet and desktop Activity shows it `embedded`,
 * beside the list.
 */
export function OrderDetail({ id, embedded = false }: { id: string; embedded?: boolean }) {
  const { data: lookup, error, revalidate, mutate } = useOrderLookup(id),
    { isWeb, mode } = useResponsiveLayout()
  const order = lookup?.kind === "order" ? lookup.order : null
  const setOrder = (o: MarketplaceOrder) => mutate({ kind: "order", order: o })
  const sidePanel = !embedded && Boolean(order) && isWeb && mode === "desktop" && chatAvailableFor(order as MarketplaceOrder)
  return order ? (
    sidePanel ? (
      <View style={styles.split}>
        <View style={styles.splitMain}>
          <MarketplaceOrderView order={order} onChange={setOrder} chatInline />
        </View>
        <View style={styles.splitChat}>
          <OrderChat orderId={order.id} embedded />
        </View>
      </View>
    ) : (
      <MarketplaceOrderView order={order} onChange={setOrder} />
    )
  ) : lookup?.kind === "other" ? (
    <LegacyOrderScreen id={id} embedded={embedded} />
  ) : (
    <ScreenScroll edges={["left", "right"]}>
      {error ? (
        <LoadError onRetry={() => void revalidate()} />
      ) : (
        <View style={{ gap: 12 }}>
          <Skeleton height={150} rounded={24} />
          <Skeleton height={72} rounded={20} />
          <Skeleton height={220} rounded={20} />
        </View>
      )}
    </ScreenScroll>
  )
}
