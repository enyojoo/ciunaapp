"use client"
import * as React from "react"
import Link from "next/link"
import { Banknote } from "@ciuna/ui-web"
import { Amount, Banner, Button, EmptyState, PageHeader, Skeleton, StatusBadge, cn } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink, Group, ListRow } from "@/components/money/ui"
import { useRecordSheet } from "@/hooks/use-record-sheet"
import { useMedia } from "@/hooks/use-media"
import { RecordLink, TableRow, TableShell, td, th } from "@/components/record-table"
import { PayoutSheet } from "@/components/earnings/record-detail"
import { methodName, type Payout } from "@/components/earnings/data"
import { PAYOUT_STATUS_KEY, PAYOUT_STATUS_TONE_WORD, useDate } from "@/components/earnings/format"

export default function PayoutsPage() {
  return <React.Suspense fallback={null}><Payouts /></React.Suspense>
}

function Payouts() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const date = useDate()
  const list = useQuery<{ payouts: Payout[] }>(can("payouts") ? "payouts" : null, () => api("/api/merchant/payouts"), { refreshMs: 60_000 })
  const wide = useMedia("(min-width: 768px)")
  const sheet = useRecordSheet()
  if (!merchant) return null
  if (!can("payouts")) return (
    <SellerNoAccess pageTitle={t("earnings.payouts.title")} titleKey="earnings.payouts.noAccess.title" bodyKey="earnings.payouts.noAccess.body" />
  )

  const payouts = list.data?.payouts ?? []
  const methodOf = (p: Payout) => methodName(p.method_snapshot, t(`earnings.kind.${p.method_snapshot?.kind ?? "bank"}`))
  const badgeOf = (p: Payout) => <StatusBadge status={PAYOUT_STATUS_TONE_WORD[p.status] ?? "neutral"} label={t(PAYOUT_STATUS_KEY[p.status] ?? "earnings.payout.status.requested")} />
  return (
    <>
      <PageHeader back={<BackLink href="/earnings" label={t("action.back")} />} title={t("earnings.payouts.title")} />
      <div className="space-y-3">
        {list.error && !list.data ? <Banner tone="destructive" title={errText(list.error.code)} action={<Button variant="secondary" onClick={() => list.reload()}>{t("action.retry")}</Button>} /> : null}
        {list.loading && !list.data ? <><Skeleton className="h-16" /><Skeleton className="h-16" /></> : null}
        {list.data && !payouts.length ? (
          <div className="rounded-[20px] bg-white"><EmptyState icon={<Banknote />} title={t("earnings.payouts.empty.title")} description={t("earnings.payouts.empty.body")} action={<Link href="/earnings" className="inline-flex h-12 items-center rounded-[14px] bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover">{t("earnings.payouts.empty.cta")}</Link>} /></div>
        ) : null}
        {!payouts.length ? null : !wide ? (
          <Group>
            {payouts.map((p) => <ListRow key={p.id} onClick={() => sheet.open(p.id)} title={date(p.requested_at)} meta={methodOf(p)} value={<Amount value={p.amount} currency={p.currency} />} badge={badgeOf(p)} />)}
          </Group>
        ) : (
          <TableShell label={t("earnings.payouts.title")}>
            <thead>
              <tr>
                <th scope="col" className={th}>{t("earnings.col.date")}</th>
                <th scope="col" className={th}>{t("earnings.payout.method")}</th>
                <th scope="col" className={cn(th, "text-right")}>{t("earnings.payout.amount")}</th>
                <th scope="col" className={cn(th, "hidden text-right lg:table-cell")}>{t("earnings.payout.fee")}</th>
                <th scope="col" className={cn(th, "text-right")}>{t("earnings.payout.received")}</th>
                <th scope="col" className={th}>{t("earnings.payout.statusCol")}</th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((p) => (
                <TableRow key={p.id} onOpen={() => sheet.open(p.id)}>
                  <td className={cn(td, "whitespace-nowrap")}><RecordLink href={`/earnings/payouts?open=${p.id}`} onOpen={() => sheet.open(p.id)}>{date(p.requested_at)}</RecordLink></td>
                  <td className={cn(td, "w-full")}>{methodOf(p)}</td>
                  <td className={cn(td, "whitespace-nowrap text-right tabular-nums")}><Amount value={p.amount} currency={p.currency} className="!text-[13px]" /></td>
                  <td className={cn(td, "hidden whitespace-nowrap text-right tabular-nums lg:table-cell")}><Amount value={p.fee} currency={p.currency} className="!text-[13px]" /></td>
                  <td className={cn(td, "whitespace-nowrap text-right font-semibold tabular-nums")}><Amount value={p.net} currency={p.currency} className="!text-[13px]" /></td>
                  <td className={td}>{badgeOf(p)}</td>
                </TableRow>
              ))}
            </tbody>
          </TableShell>
        )}
      </div>
      <PayoutSheet payout={payouts.find((p) => p.id === sheet.id) ?? null} onClose={sheet.close} onChanged={() => void list.reload()} />
    </>
  )
}
