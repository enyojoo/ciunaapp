"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { BarChart3 } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ErrorBanner } from "@/components/finance/finance-ui"
import { fapi, formatMoney } from "@/components/finance/finance-lib"
import { LogisticsAnalytics } from "@/components/logistics/logistics-analytics"
import { t, tn } from "@/lib/i18n"

interface Analytics {
  range: { from: string; to: string }
  money: Array<{ currency: string; gmv: number; commission: number; orders: number; takeRate: number }>
  orders: Array<{ line: string; paid: number; fulfilled: number; cancelled: number; open: number; fulfilmentRate: number | null; cancellationRate: number | null }>
  merchants: { live: number; officeManaged: number; inReview: number; newInRange: number; approvedInRange: number; activeInRange: number }
  applications: Record<string, number>
  reviewMedianHours: number | null
  acceptMedianMinutes: number | null
  timeToFirstOrderMedianHours: number | null
  payouts: Array<{ status: string; currency: string; count: number; amount: number }>
  daily: Array<{ day: string; orders: number; currency: string; gmv: number }>
  topMerchants: Array<{ merchantId: string; name: string; currency: string; gmv: number; orders: number }>
}

const PRESETS = [{ label: "7 days", days: 7 }, { label: "30 days", days: 30 }, { label: "90 days", days: 90 }]
const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v ?? 0)
const pct = (v: number | null) => (v === null || v === undefined ? "—" : `${v}%`)
const hours = (v: number | null | undefined) => (typeof v !== "number" || !Number.isFinite(v) ? "—" : v < 48 ? t("{n} h", { n: v }) : tn(Math.round(v / 24), "{n} days", "{n} days", { n: Math.round(v / 24) }))
const mins = (v: number | null | undefined) => (typeof v !== "number" || !Number.isFinite(v) ? "—" : t("{n} min", { n: v }))

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="gap-0 p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  )
}

/** Daily GMV bars for one currency. The table below is the accessible equivalent. */
function DailyBars({ rows, currency }: { rows: Analytics["daily"]; currency: string }) {
  const data = rows.filter((r) => r.currency === currency)
  const max = Math.max(1, ...data.map((r) => num(r.gmv)))
  if (!data.length) return <EmptyState icon={BarChart3} title={t("No fulfilled orders in this period")} hint={t("Daily GMV appears here once orders are fulfilled.")} className="py-8" />
  return (
    <div className="space-y-2">
      <div role="img" aria-label={t("Daily GMV in {currency}, highest day {amount}", { currency, amount: formatMoney(max, currency) })} className="flex h-40 items-end gap-1 border-b">
        {data.map((r) => (
          <div key={r.day} className="group relative min-w-[3px] flex-1" title={`${r.day}: ${formatMoney(num(r.gmv), currency)} · ${tn(num(r.orders), "{n} orders", "{n} orders", { n: r.orders })}`}>
            <div className="w-full rounded-t bg-primary" style={{ height: `${Math.max(2, (num(r.gmv) / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
        <span>{data[0].day}</span>
        <span>{t("Highest day {amount}", { amount: formatMoney(max, currency) })}</span>
        <span>{data[data.length - 1].day}</span>
      </div>
    </div>
  )
}

/** A titled card with an optional one-line description; tables sit flush inside it. */
function Section({ title, description, children, flush }: { title: string; description?: string; children: React.ReactNode; flush?: boolean }) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="border-b px-4 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className={flush ? "" : "p-4"}>{children}</div>
    </Card>
  )
}

const emptyRow = (cols: number, text: string) => (
  <TableRow className="hover:bg-transparent"><TableCell colSpan={cols} className="py-8 text-center text-muted-foreground">{text}</TableCell></TableRow>
)

export default function AnalyticsPage() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState<Analytics | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [currency, setCurrency] = useState<string | null>(null)
  const [tab, setTab] = useState<"marketplace" | "logistics">("marketplace")

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const to = new Date(); const from = new Date(Date.now() - (days - 1) * 86400000)
    const res = await fapi<Analytics>(`/api/admin/analytics/marketplace?from=${iso(from)}&to=${iso(to)}`)
    if (res.ok) { setData(res.data); setCurrency((c) => c ?? res.data.money[0]?.currency ?? null) } else setError(res.error)
    setLoading(false)
  }, [days])
  useEffect(() => { void load() }, [load])

  const m = data?.money.find((x) => x.currency === currency) ?? data?.money[0]
  const totalOrders = useMemo(() => data?.orders.reduce((a, o) => ({ paid: a.paid + o.paid, fulfilled: a.fulfilled + o.fulfilled, cancelled: a.cancelled + o.cancelled }), { paid: 0, fulfilled: 0, cancelled: 0 }), [data])
  const closed = (totalOrders?.fulfilled ?? 0) + (totalOrders?.cancelled ?? 0)

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Marketplace analytics")}
          description={t("Sellers, orders and money for the last {days} days (UTC).", { days })}
          actions={
            <div className="flex items-center gap-2" role="group" aria-label={t("Period")}>
              {PRESETS.map((p) => (
                <Button key={p.days} variant={days === p.days ? "default" : "outline"} aria-pressed={days === p.days} onClick={() => setDays(p.days)}>{t(p.label)}</Button>
              ))}
            </div>
          }
        />

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList aria-label={t("Analytics view")}>
            <TabsTrigger value="marketplace">{t("Marketplace")}</TabsTrigger>
            <TabsTrigger value="logistics">{t("Logistics")}</TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === "logistics" ? <LogisticsAnalytics days={days} /> : null}
        {tab === "marketplace" && error ? (
          <div className="flex flex-wrap items-center gap-3">
            <ErrorBanner message={error} />
            <Button variant="outline" size="sm" onClick={() => void load()}>{t("Retry")}</Button>
          </div>
        ) : null}
        {tab === "marketplace" && loading && !data ? (
          <div className="space-y-6" aria-busy="true" aria-label={t("Loading analytics")}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
            <Skeleton className="h-56 w-full" />
          </div>
        ) : null}

        {tab === "marketplace" && data ? (
          <>
            {data.money.length > 1 ? (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Currency")}>
                {data.money.map((x) => (
                  <Button key={x.currency} size="sm" variant={x.currency === m?.currency ? "default" : "outline"} aria-pressed={x.currency === m?.currency} onClick={() => setCurrency(x.currency)}>{x.currency}</Button>
                ))}
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Tile label={t("Gross merchandise value")} value={m ? formatMoney(num(m.gmv), m.currency) : "—"} hint={m ? tn(num(m.orders), "{n} fulfilled orders", "{n} fulfilled orders", { n: m.orders }) : t("No fulfilled orders yet")} />
              <Tile label={t("Ciuna commission")} value={m ? formatMoney(num(m.commission), m.currency) : "—"} hint={m ? t("Take rate {rate}% of item value", { rate: num(m.takeRate) }) : undefined} />
              <Tile label={t("Fulfilment rate")} value={closed ? pct(Math.round(((totalOrders?.fulfilled ?? 0) / closed) * 1000) / 10) : "—"} hint={tn(totalOrders?.paid ?? 0, "{n} paid orders", "{n} paid orders", { n: totalOrders?.paid ?? 0 })} />
              <Tile label={t("Cancellation rate")} value={closed ? pct(Math.round(((totalOrders?.cancelled ?? 0) / closed) * 1000) / 10) : "—"} hint={t("Of orders that finished")} />
              <Tile label={t("Active sellers")} value={String(data.merchants.activeInRange)} hint={`${t("{n} live", { n: data.merchants.live })} · ${t("{n} Office-managed", { n: data.merchants.officeManaged })}`} />
              <Tile label={t("New sellers")} value={String(data.merchants.newInRange)} hint={`${t("{n} approved", { n: data.merchants.approvedInRange })} · ${t("{n} in review now", { n: data.merchants.inReview })}`} />
              <Tile label={t("Median time to accept")} value={mins(data.acceptMedianMinutes)} hint={t("From payment to acceptance")} />
              <Tile label={t("Median time to first order")} value={hours(data.timeToFirstOrderMedianHours)} hint={t("From approval to first fulfilled order")} />
            </div>

            <Section title={`${t("Daily GMV")}${m ? ` (${m.currency})` : ""}`} description={t("Value of fulfilled orders per day. Hover a bar for the exact figure.")}>
              {m ? <DailyBars rows={data.daily} currency={m.currency} /> : <EmptyState icon={BarChart3} title={t("No fulfilled orders in this period")} className="py-8" />}
            </Section>

            <div className="grid gap-6 lg:grid-cols-2">
              <Section title={t("Orders by section")} description={t("Paid, fulfilled and cancelled orders per section.")} flush>
                <Table>
                  <TableHeader><TableRow><TableHead>{t("Section")}</TableHead><TableHead className="text-right">{t("Paid##orders")}</TableHead><TableHead className="text-right">{t("Fulfilled##orders")}</TableHead><TableHead className="text-right">{t("Cancelled##orders")}</TableHead><TableHead className="text-right">{t("Open##orders")}</TableHead><TableHead className="text-right">{t("Fulfilment")}</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {data.orders.length ? data.orders.map((o) => (
                      <TableRow key={o.line}><TableCell className="capitalize">{t(`${o.line}##line`)}</TableCell><TableCell className="text-right tabular-nums">{o.paid}</TableCell><TableCell className="text-right tabular-nums">{o.fulfilled}</TableCell><TableCell className="text-right tabular-nums">{o.cancelled}</TableCell><TableCell className="text-right tabular-nums">{o.open}</TableCell><TableCell className="text-right tabular-nums">{pct(o.fulfilmentRate)}</TableCell></TableRow>
                    )) : emptyRow(6, t("No seller orders in this period."))}
                  </TableBody>
                </Table>
              </Section>

              <Section title={t("Top sellers by GMV")} description={t("Sellers with the most fulfilled order value.")} flush>
                <Table>
                  <TableHeader><TableRow><TableHead>{t("Seller")}</TableHead><TableHead className="text-right">{t("Orders")}</TableHead><TableHead className="text-right">GMV</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {data.topMerchants.length ? data.topMerchants.map((s) => (
                      <TableRow key={`${s.merchantId}-${s.currency}`}><TableCell className="max-w-[240px] min-w-0 break-words"><a className="text-primary-text hover:underline" href={`/finance/merchants/${s.merchantId}`} title={s.name}>{s.name}</a></TableCell><TableCell className="text-right tabular-nums">{s.orders}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{formatMoney(num(s.gmv), s.currency)}</TableCell></TableRow>
                    )) : emptyRow(3, t("No sellers with fulfilled orders yet."))}
                  </TableBody>
                </Table>
              </Section>

              <Section title={t("Applications")} description={t("Seller applications by status in this period.")}>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                  {Object.entries(data.applications).length ? Object.entries(data.applications).map(([k, v]) => (<div key={k} className="contents"><dt className="capitalize text-muted-foreground">{t(`${k.replace(/_/g, " ")}##application`)}</dt><dd className="text-right tabular-nums">{v}</dd></div>)) : <p className="col-span-2 text-muted-foreground">{t("No applications in this period.")}</p>}
                  <dt className="text-muted-foreground">{t("Median review time")}</dt><dd className="text-right tabular-nums">{hours(data.reviewMedianHours)}</dd>
                </dl>
              </Section>

              <Section title={t("Payouts requested")} description={t("Payout requests by status and currency.")} flush>
                <Table>
                  <TableHeader><TableRow><TableHead>{t("Status")}</TableHead><TableHead className="text-right">{t("Count")}</TableHead><TableHead className="text-right">{t("Amount")}</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {data.payouts.length ? data.payouts.map((p) => (
                      <TableRow key={`${p.status}-${p.currency}`}><TableCell className="capitalize">{t(`${p.status}##payout`)}</TableCell><TableCell className="text-right tabular-nums">{p.count}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{formatMoney(num(p.amount), p.currency)}</TableCell></TableRow>
                    )) : emptyRow(3, t("No payouts in this period."))}
                  </TableBody>
                </Table>
              </Section>
            </div>
          </>
        ) : null}
      </div>
    </OfficeDashboardLayout>
  )
}
