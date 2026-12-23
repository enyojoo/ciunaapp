"use client"
import * as React from "react"
import { Amount, Banner, Button, ConfirmDialog, SidePanel, StatusBadge, useToast } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { Group, Hero, ListRow } from "@/components/money/ui"
import { FullPageLink } from "@/components/record-table"
import { PAYOUT_STATUS_KEY, PAYOUT_STATUS_TONE_WORD, useDate, useDateTime } from "./format"
import { grossOf, methodName, orderNo, type EarningItem, type Payout } from "./data"
import { ruleName } from "./rule-name"
import { DisputeBanner, disputeOpen } from "@/components/orders/dispute-banner"
import type { OrderDispute } from "@/components/orders/format"

/** What you earned on one order: gross, the Ciuna fee and its rate, and the net. Used by the sheet and /earnings/[id]. */
export function EarningBody({ item }: { item: EarningItem }) {
  const { t } = useT()
  const date = useDate()
  const rev = item.status === "reversed"
  const rule = ruleName(item, t)
  const rate = typeof item.fee_rule === "object" && item.fee_rule && item.fee_rule.percent !== null && item.fee_rule.percent !== undefined ? Number(item.fee_rule.percent) : null
  // The statement does not carry disputes, so a pending line asks its order. A role that cannot read orders just sees "pending".
  const order = useQuery<{ order: { dispute?: OrderDispute | null } }>(item.status === "pending" ? `orders:dispute:${item.order_id}` : null, () => api(`/api/merchant/orders/${item.order_id}`))
  const dispute = item.status === "pending" ? order.data?.order.dispute : null
  const held = disputeOpen(dispute)
  const sub = rev ? t("earnings.item.reversedNote") : held ? t("earnings.item.held") : item.status === "pending" && item.release_at ? t("earnings.item.availableOn", { date: date(item.release_at) }) : item.status === "available" ? t("earnings.item.availableSince", { date: date(item.released_at ?? item.release_at) }) : ""
  return (
    <div className="space-y-3.5">
      {held ? <DisputeBanner dispute={dispute} /> : null}
      <Hero eyebrow={t("earnings.detail.earned")}>
        <Amount value={rev ? 0 : item.net} currency={item.currency} size="display" className="text-[48px] leading-[52px] tracking-[-0.02em]" />
        {sub ? <p className="mt-2 text-sm text-[#C5CAD6]">{sub}</p> : null}
      </Hero>
      <Group className="rounded-[20px] border border-hairline">
        <ListRow title={t("earnings.col.items")} value={<Amount value={item.subtotal} currency={item.currency} breakdown />} />
        {item.delivery_fee ? <ListRow title={t("earnings.col.delivery")} value={<Amount value={item.delivery_fee} currency={item.currency} breakdown />} /> : null}
        <ListRow title={t("earnings.detail.total")} value={<Amount value={grossOf(item)} currency={item.currency} breakdown />} />
        <ListRow title={rate !== null ? t("earnings.detail.feeRate", { percent: rate }) : t("earnings.col.fee")} meta={rate === null ? rule : undefined} value={<Amount value={-item.commission} currency={item.currency} breakdown />} />
        <ListRow title={t("earnings.detail.net")} value={<Amount value={rev ? 0 : item.net} currency={item.currency} breakdown />} />
      </Group>
      {rev && item.reversed_reason ? <p className="px-1 text-sm text-ink-2">{item.reversed_reason}</p> : null}
    </div>
  )
}

export function EarningSheet({ item, onClose }: { item: EarningItem | null; onClose: () => void }) {
  const { t } = useT()
  return (
    <SidePanel open={Boolean(item)} onOpenChange={(o) => { if (!o) onClose() }} title={item ? t("earnings.detail.title", { id: orderNo(item) }) : t("earnings.title")}
      headerAction={item ? <FullPageLink href={`/earnings/${encodeURIComponent(item.id)}`}>{t("earnings.detail.full")}</FullPageLink> : undefined}>
      {item ? <EarningBody item={item} /> : null}
    </SidePanel>
  )
}

/** One payout: amount, fee, what arrives, where to, and Cancel while it is only requested. */
export function PayoutSheet({ payout: p, onClose, onChanged }: { payout: Payout | null; onClose: () => void; onChanged: () => void }) {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const date = useDate()
  const dateTime = useDateTime()
  const [asking, setAsking] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  async function cancel() {
    if (!p) return
    setBusy(true)
    try {
      await api(`/api/merchant/payouts/${p.id}/cancel`, { method: "POST" })
      invalidate("earnings"); invalidate("payouts")
      toast.show(t("earnings.payout.cancelled"))
      onChanged()
      onClose()
    } catch (e) { toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") } finally { setBusy(false); setAsking(false) }
  }

  const m = p?.method_snapshot
  return (
    <>
      <SidePanel open={Boolean(p)} onOpenChange={(o) => { if (!o) onClose() }} title={p ? t("earnings.payout.requestedOn", { date: date(p.requested_at) }) : t("earnings.payouts.title")}
        footer={p?.status === "requested" ? <Button variant="secondary" onClick={() => setAsking(true)}>{t("earnings.payout.cancel")}</Button> : undefined}>
        {p ? (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Amount value={p.amount} currency={p.currency} size="large" />
              <StatusBadge status={PAYOUT_STATUS_TONE_WORD[p.status] ?? "neutral"} label={t(PAYOUT_STATUS_KEY[p.status] ?? "earnings.payout.status.requested")} />
            </div>
            <Group className="rounded-[20px] border border-hairline">
              <ListRow title={t("earnings.payout.fee")} value={<Amount value={p.fee} currency={p.currency} />} />
              <ListRow title={t("earnings.payout.received")} value={<Amount value={p.net} currency={p.currency} />} />
              <ListRow title={t("earnings.payout.method")} value={methodName(m, t(`earnings.kind.${m?.kind ?? "bank"}`))} />
              {p.status === "paid" && p.paid_at ? <ListRow title={t("earnings.payout.paidOn")} value={dateTime(p.paid_at)} /> : null}
              {p.status === "paid" && p.reference ? <ListRow title={t("earnings.payout.reference")} value={<span className="break-all">{p.reference}</span>} /> : null}
            </Group>
            <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t(`earnings.payout.note.${p.status}`)}</p>
            {p.status === "rejected" && p.reason ? <Banner tone="destructive" title={t("earnings.payout.reason")}>{p.reason}</Banner> : null}
          </div>
        ) : null}
      </SidePanel>
      <ConfirmDialog open={asking && Boolean(p)} onOpenChange={(o) => !o && setAsking(false)} title={t("earnings.payout.cancel.q")} description={t("earnings.payout.cancel.body")} confirmLabel={t("earnings.payout.cancel.confirm")} cancelLabel={t("earnings.payout.cancel.keep")} destructive busy={busy} onConfirm={cancel} />
    </>
  )
}
