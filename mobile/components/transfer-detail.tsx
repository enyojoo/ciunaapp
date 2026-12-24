import { useState, type ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { Avatar } from "@/components/avatar"
import { CurrencyFlag } from "@/components/currency-flag"
import { CollapsedProgress, DetailHero, DetailStack, ReferenceLine, type ProgressStep } from "@/components/detail-kit"
import { DesignIcon } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { useToast } from "@/components/toast-provider"
import { useShareText } from "@/lib/use-share-text"
import { ApiError, authJson } from "@/lib/social-api"
import { ScreenScroll } from "@/components/screen"
import { formatTimeZone, formatWhenZone } from "@/lib/format-date"
import { maskAccount } from "@/lib/mask-account"
import { formatMoney } from "@/lib/money"
import { shortName } from "@/lib/short-name"
import { statusLabel, statusTone } from "@/lib/transactions"
import { feePercent, formatRate, transferSteps, type TransferStep } from "@/lib/transfer-view"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import type { CombinedTransaction } from "@/lib/types"
import { colors } from "@/lib/theme"

/**
 * One transfer in full (CustomerTransferDetail card): what happened to the money first, the four-step timeline, the
 * amounts, the recipient, the payment, Report a problem, and pinned Share receipt and Repeat transfer.
 * `paySlot` holds the pay-now controls shown while the transfer waits for payment.
 */
export function TransferDetail({ tx, locale, paySlot, receiptSlot, onChanged }: { tx: CombinedTransaction; locale: string; paySlot?: ReactNode; receiptSlot?: ReactNode; /** Called after the transfer changed (cancelled) so the screen reloads it. */ onChanged?: () => void }) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { showError } = useToast()
  const shareText = useShareText()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const tone = statusTone(tx.status)
  // Cancelled because the payment window closed (not by the customer): its own wording.
  const cancelledAt = (tx.events || []).find((e) => e.status === "cancelled")?.created_at
  const timedOut = tone === "cancelled" && Boolean(tx.payment_expires_at) && (!cancelledAt || new Date(cancelledAt).getTime() >= new Date(tx.payment_expires_at as string).getTime() - 5000)
  // Paid after the rate guarantee: the recipient gets what the USDT that arrived buys. Say so, with both amounts.
  const repricing = tx.settlement_metadata?.repricing
  const steps = transferSteps(tone, tx.created_at, tx.completed_at, tx.events)
  const name = shortName(tx.recipient?.full_name)
  const bank = tx.recipient?.bank_name || ""
  const sendCur = tx.send_currency || ""
  const recvCur = tx.receive_currency || ""
  const total = Number(tx.total_amount) || Number(tx.send_amount) || 0
  const fee = Number(tx.fee_amount) || 0
  const sent = Number(tx.send_amount) || 0
  const rate = Number(tx.exchange_rate)
  const pct = feePercent(fee, sent)
  const refundedLike = tone === "refunded"
  const heroAmount = tone === "pending" ? formatMoney(total, sendCur) : tone === "failed" || tone === "cancelled" || refundedLike ? formatMoney(total, sendCur) : formatMoney(tx.receive_amount, recvCur)
  const when = formatWhenZone(tx.completed_at && tone === "completed" ? tx.completed_at : tx.created_at, locale)
  const sub =
    repricing
      ? t("transferDetail.repriced.sub", { old: formatMoney(repricing.originalReceive, repricing.currency), new: formatMoney(repricing.receive, repricing.currency) })
      : timedOut
      ? t("transferDetail.timedOut.sub")
      : tone === "completed"
      ? t("transferDetail.sub.completed", { when, defaultValue: "Delivered {{when}}" })
      : tone === "pending"
        ? t("transferDetail.sub.pending", { amount: formatMoney(total, sendCur), defaultValue: "Pay {{amount}} to start your transfer." })
        : t(`transferDetail.sub.${tone}`)

  const label = (s: TransferStep) => {
    const k = ({ created: "created", payment: { waiting: "pWaiting", received: "pReceived", notReceived: "pNot" }, sent: { after: "sAfter", sending: "sSending", sent: "sSent", failed: "sFailed", notSent: "notSent" }, delivered: { default: "delivered", notSent: "notSent" }, refund: { onItsWay: "rWay", done: "rDone" } } as Record<string, string | Record<string, string>>)[s.key]
    const key = typeof k === "string" ? k : k[s.variant] || "notSent"
    return t(`transferDetail.step.${key}`, { bank: bank || t("txDetail.recipient"), name })
  }

  const repeat = () =>
    router.push(
      (sendCur && recvCur
        ? { pathname: "/send", params: { from: sendCur, to: recvCur, amount: String(tx.send_amount ?? ""), ...(tx.recipient_id ? { recipient: tx.recipient_id } : {}) } }
        : "/send") as never,
    )
  const report = () =>
    router.push({ pathname: "/support/new", params: { topic: "transfer", subject: t("transferDetail.reportSubject", { id: tx.transaction_id }), transactionId: tx.transaction_id } } as never)
  const share = () =>
    void shareText(t("txDetail.shareText", { id: tx.transaction_id, send: formatMoney(tx.send_amount, tx.send_currency), name, date: tx.created_at ? new Date(tx.created_at).toLocaleDateString(locale, { dateStyle: "medium" }) : "", defaultValue: "Ciuna transfer {{id}}: {{send}} sent to {{name}} on {{date}}." }))

  const cancelTransfer = async () => {
    setCancelling(true)
    try {
      await authJson(`/api/transactions/${encodeURIComponent(tx.transaction_id)}/cancel`, { method: "POST", body: {} })
      setConfirmCancel(false)
      onChanged?.()
    } catch (e) {
      setConfirmCancel(false)
      showError(e instanceof ApiError && e.code === "TRANSFER_NOT_CANCELLABLE" ? t("transferDetail.cancel.paid") : t("transferDetail.cancel.failed"))
      onChanged?.()
    } finally {
      setCancelling(false)
    }
  }

  const canShare = tone === "completed"
  const showQuoteTotals = tone !== "cancelled"
  const paidWith =
    tx.payment_provider === "manual"
      ? t("receipt.method_bank", { defaultValue: "Bank transfer" })
      : tx.payment_provider === "yookassa" || tx.payment_provider === "bitbanker"
        ? t("receipt.method_online", { defaultValue: "Online payment" })
        : ""
  const to = [bank, tx.recipient?.account_number ? maskAccount(tx.recipient.account_number) : ""].filter(Boolean).join(" · ")
  const progress: ProgressStep[] = steps.map((s) => ({ key: s.key, label: label(s), time: s.time ? formatTimeZone(s.time, locale) : undefined, state: s.state === "upcoming" ? "upcoming" : s.state === "done" ? "done" : s.state === "failed" ? "failed" : s.state === "stopped" ? "stopped" : "current" }))
  const eyebrow = timedOut && !repricing ? t("transferDetail.timedOut.headline") : t(`transferDetail.headline.${tone}`, { name: name || t("txDetail.recipient") })

  return (
    <View style={styles.flex}>
      <ScreenScroll edges={["left", "right"]} contentStyle={{ ...NARROW_COLUMN, paddingBottom: 32 }}>
        <DetailStack>
          <DetailHero
            eyebrow={statusLabel(t, tx.status)}
            big={tone === "pending" && paySlot ? undefined : heroAmount}
            title={timedOut || (tone === "pending" && paySlot) ? eyebrow : undefined}
            sub={tone === "failed" ? `${sub} ${t("transferDetail.safe")}` : sub}
            action={tone === "pending" ? { label: t("transferDetail.cancel.cta"), onPress: () => setConfirmCancel(true) } : undefined}
          />

          {paySlot}

          {tx.recipient ? (
            <ListGroup title={t("transferDetail.recipient")}>
              <ListRow
                title={tx.recipient.full_name || name}
                subtitle={to || undefined}
                leading={recvCur ? <CurrencyFlag code={recvCur} size={44} /> : <Avatar name={name || "?"} size={44} />}
                chevron={false}
              />
            </ListGroup>
          ) : null}

          <ListGroup title={t("detail.details", { defaultValue: "Details" })}>
            <ListRow title={t("transferDetail.sent")} value={formatMoney(showQuoteTotals ? total : sent, sendCur)} chevron={false} />
            {showQuoteTotals && fee > 0 ? <ListRow title={pct ? t("transferDetail.feePct", { pct }) : t("transferDetail.fee")} value={formatMoney(fee, sendCur)} chevron={false} /> : null}
            {showQuoteTotals && Number.isFinite(rate) && rate > 0 && sendCur && recvCur ? <ListRow title={t("transferDetail.rate")} value={`1 ${sendCur} = ${formatRate(rate)} ${recvCur}`} chevron={false} /> : null}
            {!refundedLike ? <ListRow title={t("transferDetail.gets")} value={formatMoney(tx.receive_amount, recvCur)} chevron={false} /> : null}
            {refundedLike ? <ListRow title={t("transferDetail.refunded")} value={`−${formatMoney(total, sendCur)}`} chevron={false} /> : null}
            {paidWith ? <ListRow title={t("transferDetail.paidWith")} value={paidWith} chevron={false} /> : null}
          </ListGroup>

          <CollapsedProgress steps={progress} />

          <ListGroup>
            {receiptSlot}
            {canShare ? <ListRow title={t("transferDetail.share")} leading={<IconWell><DesignIcon name="receipt" size={18} color={colors.text} /></IconWell>} onPress={share} /> : null}
            <ListRow title={t("transferDetail.repeat")} leading={<IconWell><DesignIcon name="swap" size={18} color={colors.text} /></IconWell>} onPress={repeat} />
            <ListRow title={t("detail.helpTransfer", { defaultValue: "Get help with this transfer" })} leading={<IconWell><DesignIcon name="support" size={18} color={colors.text} /></IconWell>} onPress={report} />
          </ListGroup>

          <ReferenceLine kind={t("detail.transfer", { defaultValue: "Transfer" })} value={tx.transaction_id} />
        </DetailStack>
      </ScreenScroll>
      <ConfirmDialog
        open={confirmCancel}
        title={t("transferDetail.cancel.title")}
        description={tx.payment_provider === "bitbanker" ? t("transferDetail.cancel.bodySbp") : t("transferDetail.cancel.body")}
        confirmLabel={t("transferDetail.cancel.confirm")}
        cancelLabel={t("transferDetail.cancel.keep")}
        destructive
        busy={cancelling}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => void cancelTransfer()}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
})
