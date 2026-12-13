"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Receipt } from "@ciuna/ui-web"
import { Amount, Banner, Button, EmptyState, Skeleton, StatusBadge, cn } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { useErrorText, useT } from "@/lib/i18n"
import { Group, ListRow } from "@/components/money/ui"
import { EARNING_STATUS_TONE_WORD, PAYOUT_STATUS_KEY, useDay } from "./format"
import { grossOf, methodName, orderNo, payoutCounts, payoutDate, type EarningItem, type Payout } from "./data"

export type { EarningItem } from "./data"

const LINE_KEY: Record<string, string> = { food: "earnings.rule.food", mart: "earnings.rule.mart", experts: "earnings.rule.experts" }
type Tr = (k: string, v?: Record<string, string | number>) => string

/** "Food 8%", "Expert services 12%", or "Fixed fee"; null when the API sent no rule. */
export function ruleName(i: EarningItem, t: Tr): string | null {
  const r = i.fee_rule
  if (!r) return null
  if (typeof r === "string") return r
  const line = r.line && LINE_KEY[r.line] ? t(LINE_KEY[r.line]) : t("earnings.rule.generic")
  if (r.percent !== null && r.percent !== undefined) return t("earnings.rule.percent", { line, percent: Number(r.percent) })
  if (r.fixed !== null && r.fixed !== undefined) return t("earnings.rule.fixed", { line })
  return null
}
const PAGE = 30
const WEEK = 7 * 24 * 3600 * 1000

type Entry = { key: string; at: string; item?: EarningItem; payout?: Payout }

/**
 * The statement lines: one per fulfilled order and per payout, newest first.
 * Phones show groups of rows ("This week", then "Earlier"); from 768px it is a table: Date, Order or payout, Gross, Fee, Net.
 */
export function Activity({ payouts, canSeePayouts }: { payouts: Payout[]; canSeePayouts: boolean }) {
  const { t } = useT()
  const errText = useErrorText()
  const router = useRouter()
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
          href={`/earnings/${encodeURIComponent(i.id)}`}
          title={<span className={cn(rev && "text-ink-2 line-through")}>#{orderNo(i)}</span>}
          meta={<>{t("earnings.gross")} <Amount value={grossOf(i)} currency={i.currency} className="text-[13px]" /> · {t("earnings.fee")} <Amount value={-i.commission} currency={i.currency} className="text-[13px]" /></>}
          value={rev ? <span className="text-ink-2">—</span> : <Amount value={i.net} currency={i.currency} />}
          badge={badge(i)}
        />
      )
    }
    const p = e.payout!
    return <ListRow key={e.key} href="/earnings/payouts" title={payoutTitle(p)} meta={payoutMeta(p)} value={<Amount value={-p.amount} currency={p.currency} />} />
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

      <div className="space-y-4 md:hidden">
        {thisWeek.length ? <Group title={t("earnings.thisWeek")}>{thisWeek.map(row)}</Group> : null}
        {earlier.length ? <Group title={t("earnings.earlier")}>{earlier.map(row)}</Group> : null}
      </div>

      <div className="hidden overflow-x-auto rounded-[20px] border border-hairline bg-white md:block">
        <table className="w-full border-collapse text-[13px] font-medium leading-[18px]">
          <thead>
            <tr className="border-b border-hairline bg-paper text-left text-xs font-semibold uppercase tracking-[0.04em] text-ink-2">
              <th className="px-3.5 py-2.5 font-semibold">{t("earnings.col.date")}</th>
              <th className="px-3.5 py-2.5 font-semibold">{t("earnings.col.orderOrPayout")}</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">{t("earnings.gross")}</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">{t("earnings.fee")}</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">{t("earnings.col.net")}</th>
            </tr>
          </thead>
          <tbody className="[&>tr:not(:last-child)]:border-b [&>tr]:border-hairline">
            {entries.map((e) => {
              const i = e.item
              const p = e.payout
              const rev = i?.status === "reversed"
              return (
                <tr key={e.key} onClick={i ? () => router.push(`/earnings/${encodeURIComponent(i.id)}`) : p ? () => router.push("/earnings/payouts") : undefined} className="cursor-pointer transition-colors hover:bg-plate-quiet/60">
                  <td className="whitespace-nowrap px-3.5 py-[11px]">{day(e.at)}</td>
                  <td className="px-3.5 py-[11px]">
                    {i ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <Link href={`/earnings/${encodeURIComponent(i.id)}`} className={cn("font-semibold text-ink outline-none hover:underline focus-visible:underline", rev && "line-through")} onClick={(ev) => ev.stopPropagation()}>#{orderNo(i)}</Link>
                        {badge(i)}
                      </span>
                    ) : p ? <span className="font-semibold text-ink">{payoutTitle(p)}</span> : null}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-[11px] text-right tabular-nums">{i ? <Amount value={grossOf(i)} currency={i.currency} className="text-[13px]" /> : null}</td>
                  <td className="whitespace-nowrap px-3.5 py-[11px] text-right tabular-nums">{i ? <Amount value={-i.commission} currency={i.currency} className="text-[13px]" /> : null}</td>
                  <td className="whitespace-nowrap px-3.5 py-[11px] text-right font-semibold tabular-nums">
                    {i ? (rev ? <span className="text-ink-2">—</span> : <Amount value={i.net} currency={i.currency} className="text-[13px]" />) : p ? <Amount value={-p.amount} currency={p.currency} className="text-[13px]" /> : null}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {loadMore}
    </div>
  )
}
