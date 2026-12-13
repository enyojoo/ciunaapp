import { type ReactNode } from "react"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { CollapsedProgress, DetailHero, DetailStack, ReferenceLine, type ProgressStep } from "@/components/detail-kit"
import { DesignIcon } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { ScreenScroll } from "@/components/screen"
import { formatMoney } from "@/lib/money"
import { formatDateTimeLine, isReferralPayout, statusLabel, statusTone } from "@/lib/transactions"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { colors } from "@/lib/theme"
import type { CombinedTransaction } from "@/lib/types"

type Snap = {
  productTitle?: string
  fundedAmount?: number
  fundedCurrency?: string
  items?: { title: string; quantity: number; lineTotal: number }[]
  contactName?: string
  contactPhone?: string
  fulfillmentType?: "online" | "in_person" | "vendor"
  deliveryAddressLine?: string | null
  formAnswers?: Record<string, unknown>
}

/**
 * Orders placed before the marketplace (Ciuna Hub purchases) and referral payouts, drawn with the same anatomy as every
 * other order and transfer: status hero, summary groups, collapsed progress, the reference last.
 */
export function LegacyHubDetail({
  tx,
  locale,
  hubFeeAmount,
  payNowSlot,
}: {
  tx: CombinedTransaction
  locale: string
  /** Hub fee in the product's currency (worked out by the caller). */
  hubFeeAmount: number
  payNowSlot?: ReactNode
}) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const referral = isReferralPayout(tx)
  const tone = statusTone(tx.status)
  const snap = (tx.hub_snapshot as Snap | null) || undefined
  const sendCur = tx.send_currency || ""
  const receiveCur = String(snap?.fundedCurrency || tx.receive_currency || "")
  const items = Array.isArray(snap?.items) ? snap!.items! : null
  const productPrice = snap?.fundedAmount != null && Number.isFinite(Number(snap.fundedAmount)) ? Number(snap.fundedAmount) : Number(tx.receive_amount) || 0
  const fee = Number(tx.fee_amount) || 0
  const rate = Number(tx.exchange_rate)
  const total = referral ? Number(tx.send_amount) || 0 : Number(tx.total_amount) || 0
  const free = t("send.free", { defaultValue: "Free" })

  const description =
    tone === "failed" ? t("txDetail.statusTxnFailedDesc")
    : tone === "cancelled" ? t("txDetail.statusTxnCancelledDesc")
    : referral ? t("txDetail.payoutProcessingGenericDesc")
    : tone === "completed" ? t("txTimeline.hubOrderCompletedDesc")
    : t("txDetail.hubStatusFulfillmentStartedDesc")

  const mid = referral ? t("txTimeline.processing") : t("txTimeline.hubProcessingSend")
  const last = referral ? t("txTimeline.payoutSent") : t("txTimeline.completed")
  const first = referral ? t("txTimeline.payoutSubmitted") : t("txTimeline.initiated")
  const created = formatDateTimeLine(tx.created_at, locale)
  const steps: ProgressStep[] =
    tone === "completed"
      ? [{ key: "a", label: first, time: created, state: "done" }, { key: "b", label: mid, state: "done" }, { key: "c", label: last, state: "done" }]
      : tone === "processing"
        ? [{ key: "a", label: first, time: created, state: "done" }, { key: "b", label: mid, state: "current" }, { key: "c", label: last, state: "upcoming" }]
        : tone === "failed" || tone === "cancelled"
          ? [{ key: "a", label: first, time: created, state: "done" }, { key: "b", label: tone === "failed" ? t("txDetail.statusTxnFailed") : t("txDetail.statusTxnCancelled"), state: tone === "failed" ? "failed" : "stopped" }]
          : [{ key: "a", label: first, time: created, state: "current" }, { key: "b", label: mid, state: "upcoming" }, { key: "c", label: last, state: "upcoming" }]

  const contactName = String(snap?.contactName || "").trim()
  const contactPhone = String(snap?.contactPhone || "").trim()
  const address = snap?.fulfillmentType === "in_person" ? String(snap?.deliveryAddressLine || "").trim() : ""
  const comment = typeof snap?.formAnswers?.comment === "string" ? String(snap.formAnswers.comment).trim() : ""
  const row = (key: string, title: string, value: string) => <ListRow key={key} title={title} value={value} chevron={false} />

  return (
    <ScreenScroll edges={["left", "right", "bottom"]} contentStyle={NARROW_COLUMN}>
      <DetailStack>
        <DetailHero
          eyebrow={statusLabel(t, tx.status)}
          title={referral ? t("txDetail.payoutStatus") : typeof snap?.productTitle === "string" && snap.productTitle ? snap.productTitle : t("hub.checkout.orderSummary", { defaultValue: "Order" })}
          big={formatMoney(total, sendCur)}
          sub={description}
        />
        {payNowSlot}

        {referral ? (
          <ListGroup title={t("txDetail.payoutSummary")}>
            {row("w", t("txDetail.withdrawalAmount"), formatMoney(tx.send_amount, sendCur))}
            {row("f", t("txDetail.fee"), fee === 0 ? t("txDetail.free") : formatMoney(fee, sendCur))}
            {tx.recipient?.bank_name ? row("b", t("txDetail.recipient"), [tx.recipient.full_name, tx.recipient.bank_name].filter(Boolean).join(" · ")) : null}
          </ListGroup>
        ) : (
          <>
            <ListGroup title={t("hub.checkout.orderSummary", { defaultValue: "Order summary" })}>
              {items
                ? items.map((it, i) => row(`i${i}`, it.quantity > 1 ? `${it.title} ×${it.quantity}` : it.title, formatMoney(it.lineTotal, receiveCur)))
                : row("p", t("hub.checkout.productLabel"), typeof snap?.productTitle === "string" ? snap.productTitle : "—")}
              {row("pp", t("hub.checkout.productPrice"), formatMoney(productPrice, receiveCur))}
              {row("hf", t("hub.checkout.hubFee"), hubFeeAmount === 0 ? free : formatMoney(hubFeeAmount, receiveCur))}
              {fee > 0 ? row("f", t("send.fee"), formatMoney(fee, sendCur)) : null}
              {Number.isFinite(rate) && rate > 0 && sendCur && receiveCur && sendCur !== receiveCur ? row("r", t("hub.checkout.exchangeRate", { defaultValue: "Exchange rate" }), `1 ${sendCur} = ${rate.toFixed(2)} ${receiveCur}`) : null}
              {row("t", t("marketplace.total", { defaultValue: "Total to pay" }), formatMoney(tx.total_amount, sendCur))}
              {tx.payment_provider === "yookassa" ? row("pm", t("hub.checkout.paymentMethod", { defaultValue: "Payment method" }), t("hub.checkout.paidOnline", { defaultValue: "Paid online" })) : null}
            </ListGroup>
            {contactName || contactPhone || address || comment ? (
              <ListGroup title={t("hub.checkout.fulfillmentSummary")}>
                {contactName ? row("cn", t("marketplace.contactName", { defaultValue: "Your name" }), contactName) : null}
                {contactPhone ? row("cp", t("marketplace.contactPhone", { defaultValue: "Phone" }), contactPhone) : null}
                {address ? row("ad", t("marketplace.address", { defaultValue: "Address" }), address) : null}
                {comment ? row("cm", t("marketplace.note", { defaultValue: "Note" }), comment) : null}
              </ListGroup>
            ) : null}
          </>
        )}

        <CollapsedProgress steps={steps} />

        <ListGroup>
          <ListRow
            title={referral ? t("txDetail.backToReferrals") : t("hub.backToHub")}
            leading={<IconWell><DesignIcon name={referral ? "gift" : "bag"} size={18} color={colors.text} /></IconWell>}
            onPress={() => router.push((referral ? "/referrals" : "/(app)/hub") as never)}
          />
          <ListRow
            title={t("detail.helpOrder", { defaultValue: "Get help with this order" })}
            leading={<IconWell><DesignIcon name="support" size={18} color={colors.text} /></IconWell>}
            onPress={() => router.push({ pathname: "/support/new", params: { topic: referral ? "account" : "order", subject: tx.transaction_id } } as never)}
          />
        </ListGroup>

        <ReferenceLine value={tx.transaction_id} />
      </DetailStack>
    </ScreenScroll>
  )
}

