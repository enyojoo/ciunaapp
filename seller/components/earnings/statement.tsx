"use client"
import * as React from "react"
import { Receipt } from "@ciuna/ui-web"
import { Amount, Banner, Button, EmptyState, Skeleton, StatusBadge, cn } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { useErrorText, useT } from "@/lib/i18n"
import { Group, ListRow } from "@/components/money/ui"
import { EARNING_STATUS_TONE_WORD, PAYOUT_STATUS_KEY, useDay } from "./format"
import { grossOf, methodName, orderNo, payoutCounts, payoutDate, type EarningItem, type Payout } from "./data"
import { useRecordSheet } from "@/hooks/use-record-sheet"
import { useMedia } from "@/hooks/use-media"
import { RecordLink, TableRow, TableShell, td, th } from "@/components/record-table"
import { EarningSheet, PayoutSheet } from "./record-detail"

export type { EarningItem } from "./data"

const PAGE = 30
const WEEK = 7 * 24 * 3600 * 1000

type Entry = { key: string; at: string; item?: EarningItem; payout?: Payout }

/**
 * The statement lines: one per fulfilled order and per payout, newest first.
 * Phones show groups of rows ("This week", then "Earlier"); from 768px it is a table: Date, Order or payout, Gross, Fee, Net.
 * A line opens in the right-hand sheet.
 */
export function Activity({ payouts, canSeePayouts, onChanged }: { payouts: Payout[]; canSeePayouts: boolean; onChanged: () => void }) {
  const { t } = useT()
  const errText = useErrorText()
  const wide = useMedia("(min-width: 768px)")
  const itemSheet = useRecordSheet("item")
  const payoutSheet = useRecordSheet("payout")
  const day = useDay()
  const [items, setItems] = React.useState<EarningItem[]>([])
  const [total, setTotal] = React.useState(0)
  const [loading, setLoading] = React.useState(true)
  const [more, setMore] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const seq = React.useRef(0)

  const load = React.useCallback(async (offset: number) => {
    const id = ++seq.current
    offset ? setMore(true) : setLoading(true)
    try {
      const res = await api<{ items: EarningItem[]; total: number }>(`/api/merchant/earnings/items?limit=${PAGE}&offset=${offset}`)
      if (id !== seq.current) return
      setItems((prev) => (offset ? [...prev, ...res.items] : res.items))
      setTotal(res.total)
      setError(null)
    } catch (e) {
      if (id === seq.current) setError(errText(e instanceof ApiError ? e.code : undefined))
    } finally {
      if (id === seq.current) { setLoading(false); setMore(false) }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => { void load(0) }, [load])

  const entries = React.useMemo<Entry[]>(() => {
    // Payouts are not paged: show only those newer than the oldest loaded order until every order is loaded.
    const cutoff = items.length < total && items.length ? new Date(items[items.length - 1].fulfilled_at).getTime() : 0
    const list: Entry[] = items.map((i) => ({ key: `i${i.id}`, at: i.fulfilled_at, item: i }))
    if (canSeePayouts) for (const p of payouts) if (payoutCounts(p) && new Date(payoutDate(p)).getTime() >= cutoff) list.push({ key: `p${p.id}`, at: payoutDate(p), payout: p })
    return list.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  }, [items, total, payouts, canSeePayouts])

  const weekAgo = Date.now() - WEEK
  const thisWeek = entries.filter((e) => new Date(e.at).getTime() >= weekAgo)
  const earlier = entries.filter((e) => new Date(e.at).getTime() < weekAgo)

  const badge = (i: EarningItem) => i.status === "available" ? null : <StatusBadge status={EARNING_STATUS_TONE_WORD[i.status] ?? "neutral"} label={t(`earnings.item.${i.status}`)} />
  const payoutTitle = (p: Payout) => t("earnings.payoutTo", { method: methodName(p.method_snapshot, t(`earnings.kind.${p.method_snapshot?.kind ?? "bank"}`)) })
  const payoutMeta = (p: Payout) => `${day(payoutDate(p))}${p.status === "paid" ? "" : ` · ${t(PAYOUT_STATUS_KEY[p.status] ?? "earnings.payout.status.requested")}`}`

  const row = (e: Entry) => {
    if (e.item) {
      const i = e.item
      const rev = i.status === "reversed"
      return (
        <ListRow
          key={e.key}
          onClick={() => itemSheet.open(i.id)}
          title={<span className={cn(rev && "text-ink-2 line-through")}>#{orderNo(i)}</span>}
          meta={<>{t("earnings.gross")} <Amount value={grossOf(i)} currency={i.currency} className="text-[13px]" /> · {t("earnings.fee")} <Amount value={-i.commission} currency={i.currency} className="text-[13px]" /></>}
          value={rev ? <span className="text-ink-2">—</span> : <Amount value={i.net} currency={i.currency} />}
          badge={badge(i)}
        />
      )
    }
    const p = e.payout!
    return <ListRow key={e.key} onClick={() => payoutSheet.open(p.id)} title={payoutTitle(p)} meta={payoutMeta(p)} value={<Amount value={-p.amount} currency={p.currency} />} />
  }

  if (error && !items.length) return <Banner tone="destructive" title={error} action={<Button variant="secondary" size="sm" onClick={() => void load(0)}>{t("action.retry")}</Button>} />
  if (loading && !items.length) return <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-16" /></div>
  if (!entries.length) return <div className="rounded-[20px] bg-white"><EmptyState icon={<Receipt />} title={t("earnings.empty.all.title")} description={t("earnings.empty.all.body")} /></div>

  const loadMore = items.length < total ? (
    <div className="flex justify-center"><Button variant="secondary" busy={more} onClick={() => load(items.length)}>{t("earnings.loadMore")}</Button></div>
  ) : null

  return (
    <div className="space-y-4">
      {error ? <Banner tone="destructive" title={error} action={<Button variant="secondary" size="sm" onClick={() => void load(items.length)}>{t("action.retry")}</Button>} /> : null}

      {!wide ? (
        <div className="space-y-4">
          {thisWeek.length ? <Group title={t("earnings.thisWeek")}>{thisWeek.map(row)}</Group> : null}
          {earlier.length ? <Group title={t("earnings.earlier")}>{earlier.map(row)}</Group> : null}
        </div>
      ) : (
        <TableShell>
          <thead>
            <tr>
              <th scope="col" className={th}>{t("earnings.col.date")}</th>
              <th scope="col" className={th}>{t("earnings.col.orderOrPayout")}</th>
              <th scope="col" className={cn(th, "text-right")}>{t("earnings.gross")}</th>
              <th scope="col" className={cn(th, "text-right")}>{t("earnings.fee")}</th>
              <th scope="col" className={cn(th, "text-right")}>{t("earnings.col.net")}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => {
              const i = e.item
              const p = e.payout
              const rev = i?.status === "reversed"
              const open = () => (i ? itemSheet.open(i.id) : payoutSheet.open(p!.id))
              return (
                <TableRow key={e.key} onOpen={open}>
                  <td className={cn(td, "whitespace-nowrap")}>{day(e.at)}</td>
                  <td className={cn(td, "w-full")}>
                    {i ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <RecordLink href={`/earnings/${encodeURIComponent(i.id)}`} onOpen={open} className={cn(rev && "line-through")}>#{orderNo(i)}</RecordLink>
                        {badge(i)}
                      </span>
                    ) : p ? <RecordLink href="/earnings/payouts" onOpen={open}>{payoutTitle(p)}</RecordLink> : null}
                  </td>
                  <td className={cn(td, "whitespace-nowrap text-right tabular-nums")}>{i ? <Amount value={grossOf(i)} currency={i.currency} className="!text-[13px]" /> : null}</td>
                  <td className={cn(td, "whitespace-nowrap text-right tabular-nums")}>{i ? <Amount value={-i.commission} currency={i.currency} className="!text-[13px]" /> : null}</td>
                  <td className={cn(td, "whitespace-nowrap text-right font-semibold tabular-nums")}>
                    {i ? (rev ? <span className="text-ink-2">—</span> : <Amount value={i.net} currency={i.currency} className="!text-[13px]" />) : p ? <Amount value={-p.amount} currency={p.currency} className="!text-[13px]" /> : null}
                  </td>
                </TableRow>
              )
            })}
          </tbody>
        </TableShell>
      )}

      {loadMore}
      <EarningSheet item={items.find((i) => i.id === itemSheet.id) ?? null} onClose={itemSheet.close} />
      <PayoutSheet payout={payouts.find((p) => p.id === payoutSheet.id) ?? null} onClose={payoutSheet.close} onChanged={onChanged} />
    </div>
  )
}
