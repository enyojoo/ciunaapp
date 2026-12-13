"use client"
import * as React from "react"
import { useParams } from "next/navigation"
import { Amount, Banner, EmptyState, PageHeader, Skeleton } from "@ciuna/ui-web"
import { Receipt } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink, Group, Hero, ListRow } from "@/components/money/ui"
import { useDate } from "@/components/earnings/format"
import { grossOf, orderNo, type EarningItem } from "@/components/earnings/data"
import { ruleName } from "@/components/earnings/statement"

/** Earning detail: what you earned on one order, with its gross, the Ciuna fee and its rate, and the net. */
export default function EarningDetailPage() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const date = useDate()
  const params = useParams<{ id: string }>()
  const id = decodeURIComponent(String(params?.id ?? ""))
  const q = useQuery<{ items: EarningItem[] }>(can("earnings") ? "earnings:recent" : null, () => api("/api/merchant/earnings/items?limit=100"))
  if (!merchant) return null
  if (!can("earnings")) return <SellerNoAccess pageTitle={t("earnings.title")} titleKey="earnings.noAccess.title" bodyKey="earnings.noAccess.body" />

  const item = q.data?.items.find((i) => i.id === id)
  const back = <BackLink href="/earnings" label={t("action.back")} />
  if (!item) {
    return (
      <>
        <PageHeader back={back} title={t("earnings.title")} />
        {q.error && !q.data ? <Banner tone="destructive" title={errText(q.error.code)} /> : q.loading && !q.data ? <Skeleton className="h-40 rounded-[28px]" /> : (
          <div className="rounded-[20px] bg-white"><EmptyState icon={<Receipt />} title={t("earnings.detail.notFound")} /></div>
        )}
      </>
    )
  }

  const rev = item.status === "reversed"
  const rule = ruleName(item, t)
  const rate = typeof item.fee_rule === "object" && item.fee_rule && item.fee_rule.percent !== null && item.fee_rule.percent !== undefined ? Number(item.fee_rule.percent) : null
  const sub = rev ? t("earnings.item.reversedNote") : item.status === "pending" && item.release_at ? t("earnings.item.availableOn", { date: date(item.release_at) }) : item.status === "available" ? t("earnings.item.availableSince", { date: date(item.released_at ?? item.release_at) }) : ""
  return (
    <>
      <PageHeader back={back} title={t("earnings.detail.title", { id: orderNo(item) })} />
      <div className="space-y-3.5">
        <Hero eyebrow={t("earnings.detail.earned")}>
          <Amount value={rev ? 0 : item.net} currency={item.currency} size="display" className="text-[48px] leading-[52px] tracking-[-0.02em]" />
          {sub ? <p className="mt-2 text-sm text-[#C5CAD6]">{sub}</p> : null}
        </Hero>
        <Group>
          <ListRow title={t("earnings.col.items")} value={<Amount value={item.subtotal} currency={item.currency} breakdown />} />
          {item.delivery_fee ? <ListRow title={t("earnings.col.delivery")} value={<Amount value={item.delivery_fee} currency={item.currency} breakdown />} /> : null}
          <ListRow title={t("earnings.detail.total")} value={<Amount value={grossOf(item)} currency={item.currency} breakdown />} />
          <ListRow title={rate !== null ? t("earnings.detail.feeRate", { percent: rate }) : t("earnings.col.fee")} meta={rate === null ? rule : undefined} value={<Amount value={-item.commission} currency={item.currency} breakdown />} />
          <ListRow title={t("earnings.detail.net")} value={<Amount value={rev ? 0 : item.net} currency={item.currency} breakdown />} />
        </Group>
        {rev && item.reversed_reason ? <p className="px-1 text-sm text-ink-2">{item.reversed_reason}</p> : null}
      </div>
    </>
  )
}
