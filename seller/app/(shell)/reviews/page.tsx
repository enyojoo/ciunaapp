"use client"
import * as React from "react"
import { Star } from "@ciuna/ui-web"
import { Banner, Button, EmptyState, PageHeader, Skeleton, StatusBadge, Tabs, cn } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { PAGE, type ReviewTab, type ReviewsResponse, type SellerReview } from "@/components/reviews/logic"
import { ReviewSheet } from "@/components/reviews/review-sheet"
import { Avatar, Group, ListRow } from "@/components/money/ui"
import { RecordLink, TableRow, TableShell, td, th } from "@/components/record-table"
import { useRecordSheet } from "@/hooks/use-record-sheet"
import { useMedia } from "@/hooks/use-media"
import { dateLocale } from "@/components/orders/format"
import { format } from "date-fns"
import { SummaryCard } from "@/components/reviews/summary-card"

export default function ReviewsPage() {
  const { t } = useT()
  const { can } = useSeller()
  if (!can("orders")) {
    return (
      <SellerNoAccess pageTitle={t("reviews.title")} titleKey="reviews.noAccess.title" bodyKey="reviews.noAccess.body" />
    )
  }
  return <React.Suspense fallback={null}><ReviewsList /></React.Suspense>
}

function ReviewsList() {
  const { t, locale } = useT()
  const errText = useErrorText()
  const [tab, setTab] = React.useState<ReviewTab>("all")
  const [limit, setLimit] = React.useState(PAGE)
  // Rows under 768, a table from 768. A review opens, and is answered, in the right-hand sheet.
  const wide = useMedia("(min-width: 768px)")
  const sheet = useRecordSheet()
  const { data, error, loading, reload } = useQuery<ReviewsResponse>(`reviews:${tab}:${limit}`, () => api<ReviewsResponse>(`/api/merchant/reviews?status=${tab}&limit=${limit}`), { refreshMs: 60_000 })

  const tabs = [
    { value: "all" as const, label: t("reviews.tab.all") },
    { value: "needs_reply" as const, label: t("reviews.tab.needsReply"), count: data?.needs_reply },
  ]
  const nameOf = (r: SellerReview) => r.customer_first_name || t("reviews.customer")
  const starsOf = (r: SellerReview) => { const n = Math.max(0, Math.min(5, Math.round(r.rating))); return <span aria-label={t("reviews.stars", { n })} className="whitespace-nowrap">{n} ★</span> }
  const dateOf = (r: SellerReview) => format(new Date(r.created_at), "PP", { locale: dateLocale(locale) })
  const stateOf = (r: SellerReview) => <StatusBadge status={r.reply ? "completed" : "pending"} label={t(r.reply ? "reviews.replied" : "reviews.tab.needsReply")} />
  const retry = <Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>

  return (
    <>
      <PageHeader title={t("reviews.title")} />
      <div className="space-y-3">
        {data ? <SummaryCard summary={data.summary} needsReply={data.needs_reply} /> : null}
        <Tabs value={tab} onChange={(v) => { setTab(v); setLimit(PAGE) }} items={tabs} />
        <div role="tabpanel" aria-busy={loading}>
          {loading && !data ? (
            <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-[20px]" />)}</div>
          ) : error && !data ? (
            <Banner tone="destructive" title={errText(error.code)} action={retry} />
          ) : data && data.reviews.length === 0 ? (
            <div className="rounded-[20px] bg-white">
              {tab === "needs_reply" && data.summary.count > 0
                ? <EmptyState icon={<Star />} title={t("reviews.empty.caughtUp.title")} description={t("reviews.empty.caughtUp.body")} />
                : <EmptyState icon={<Star />} title={t("reviews.empty.title")} description={t("reviews.empty.body")} />}
            </div>
          ) : (
            <>
              {error ? <div className="mb-3"><Banner tone="warning" title={errText(error.code)} action={retry} /></div> : null}
              {!wide ? (
                <Group>
                  {data?.reviews.map((r) => <ListRow key={r.id} onClick={() => sheet.open(r.id)} lead={<Avatar name={nameOf(r)} />} title={<>{nameOf(r)} · {starsOf(r)}</>} meta={<span className="break-words">{r.body || t("reviews.noText")}</span>} badge={stateOf(r)} />)}
                </Group>
              ) : (
                <TableShell label={t("reviews.title")}>
                  <thead>
                    <tr>
                      <th scope="col" className={th}>{t("reviews.col.customer")}</th>
                      <th scope="col" className={th}>{t("reviews.col.rating")}</th>
                      <th scope="col" className={th}>{t("reviews.col.review")}</th>
                      <th scope="col" className={cn(th, "hidden lg:table-cell")}>{t("reviews.col.date")}</th>
                      <th scope="col" className={th}>{t("reviews.col.reply")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.reviews.map((r) => (
                      <TableRow key={r.id} onOpen={() => sheet.open(r.id)}>
                        <td className={cn(td, "whitespace-nowrap")}><RecordLink href={`/reviews?open=${r.id}`} onOpen={() => sheet.open(r.id)}>{nameOf(r)}</RecordLink></td>
                        <td className={td}>{starsOf(r)}</td>
                        <td className={cn(td, "w-full max-w-0")}><p className={cn("min-w-0 break-words", !r.body && "text-ink-2")}>{r.body || t("reviews.noText")}</p></td>
                        <td className={cn(td, "hidden whitespace-nowrap text-ink-2 lg:table-cell")}>{dateOf(r)}</td>
                        <td className={cn(td, "whitespace-nowrap")}>{stateOf(r)}</td>
                      </TableRow>
                    ))}
                  </tbody>
                </TableShell>
              )}
              {data && data.total > data.reviews.length ? (
                <div className="mt-4 flex justify-center">
                  <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>{t("reviews.more")}</Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
      <ReviewSheet review={data?.reviews.find((r) => r.id === sheet.id) ?? null} onClose={sheet.close} onDone={() => void reload()} />
    </>
  )
}
