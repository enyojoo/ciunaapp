"use client"

import { StatTile } from "@/components/ui/stat-tile"
import { useMemo, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/office/page-header"
import { NeedsAction } from "@/components/dashboard/needs-action"
import { useOfficeData } from "@/hooks/use-office-data"
import { useQueues } from "@/lib/office-queues"
import { useDashboardData } from "@/lib/dashboard-data"
import { Panel } from "@/components/office/panel"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCurrency as formatMoney } from "@/utils/currency"
import { dashboardNumbers, PERIODS, type Period } from "@/lib/dashboard-numbers"
import { cn } from "@/lib/utils"
import { intlLocale, t } from "@/lib/i18n"


/** The OfficeDashboard card: period switch, numbers, volume by line, what needs attention, recent activity and service lines. */
export default function AdminDashboardPage() {
  const { data, loading, error } = useOfficeData()
  const { queues } = useQueues()
  const [period, setPeriod] = useState<Period>("today")
  const base: string = data?.baseCurrency || "NGN"
  const full = useDashboardData()
  const n = useMemo(() => dashboardNumbers(full.data?.transactions ?? [], base, data?.exchangeRates ?? [], period), [full.data, data, base, period])
  const customers = full.data?.customers || data?.stats?.totalUsers || 0
  const activity: any[] = data?.recentActivity ?? []
  const lineTotal = n.lines.reduce((s, l) => s + l.volume, 0)
  const overSla = Object.values(queues).reduce((sum, q) => sum + (q && !q.unavailable ? q.over_sla ?? 0 : 0), 0)
  const max = Math.max(1, ...n.days.map((d) => d.volume))

  const periods = (
    <div role="group" aria-label={t("Period")} className="flex gap-0.5 rounded-[14px] bg-muted p-[3px]">
      {PERIODS.map((p) => (
        <button key={p.key} type="button" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)} className={cn("h-9 whitespace-nowrap rounded-[11px] px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring", period === p.key ? "bg-card text-foreground shadow-[0_1px_3px_rgba(20,22,28,.12)]" : "text-muted-foreground")}>
          {t(p.label)}
        </button>
      ))}
    </div>
  )

  return (
    <OfficeDashboardLayout>
      <div className="space-y-4">
        <PageHeader title={t("Dashboard")} actions={periods} />

        {error && !data ? (
          <p className="flex flex-wrap items-center gap-3 rounded-xl bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>{t("Retry")}</Button>
          </p>
        ) : full.error ? (
          <p className="flex flex-wrap items-center gap-3 rounded-xl bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{t("Could not load the dashboard numbers.")}</span>
            <Button variant="outline" size="sm" onClick={full.reload}>{t("Retry")}</Button>
          </p>
        ) : (loading && !data) || !full.data ? (
          <div className="space-y-4" aria-busy="true" aria-label={t("Loading the dashboard")}>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[104px] rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              <StatTile label={n.volumeLabel} value={formatMoney(n.volume.now, base)} delta={n.volume.delta} down={n.volume.down} />
              <StatTile label={t("Transfers")} value={n.transfers.now.toLocaleString(intlLocale())} delta={n.transfers.delta} down={n.transfers.down} />
              <StatTile label={t("Orders")} value={n.orders.now.toLocaleString(intlLocale())} delta={n.orders.delta} down={n.orders.down} />
              <StatTile label={t("Customers")} value={customers.toLocaleString(intlLocale())} />
              <StatTile label={t("Queues over SLA")} value={String(overSla)} delta={t("Target 0")} down={overSla > 0} alert={overSla > 0} />
            </div>
            <div className="grid items-stretch gap-4 xl:grid-cols-[1.3fr_1fr]">
              <section className="flex flex-col rounded-2xl border bg-card p-5">
                <h2 className="mb-4 text-base font-semibold">{t("Volume by line · last 7 days")}</h2>
                <ul className="flex min-h-40 flex-1 items-stretch gap-2.5">
                  {n.days.map((d, i) => (
                    <li key={d.key} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" title={`${d.label}: ${formatMoney(d.volume, base)}`}>
                      <span className="relative w-full flex-1" aria-hidden>
                        <span className={cn("absolute inset-x-0 bottom-0 rounded-lg", i === n.days.length - 1 ? "bg-ink" : "bg-muted")} style={{ height: `${Math.max(4, (d.volume / max) * 100)}%` }} />
                      </span>
                      <span className="text-[11px] text-muted-foreground">{d.label}</span>
                      <span className="sr-only">{formatMoney(d.volume, base)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                  {n.shares.map((s) => <span key={s.line}>{t(`${s.line}##line`)} {s.percent}%</span>)}
                </p>
              </section>
              <NeedsAction />
            </div>

            <div className="grid items-start gap-4 xl:grid-cols-[1.3fr_1fr]">
              <Panel title={t("Recent activity")}>
                {activity.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("Transfers appear here as they happen.")}</p>
                ) : (
                  <ul className="divide-y">
                    {activity.map((a: any) => (
                      <li key={a.id} className="flex items-start justify-between gap-3 py-2.5">
                        <span className="min-w-0">
                          <span className="block break-words text-sm font-semibold">{a.message}</span>
                          {a.user ? <span className="block min-w-0 break-words text-[13px] text-muted-foreground">{a.user}</span> : null}
                        </span>
                        <span className="shrink-0 text-right">
                          {a.amount ? <span className="block text-sm font-semibold tabular-nums">{a.amount}</span> : null}
                          <span className="block text-[13px] text-muted-foreground">{a.time}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title={period === "today" ? t("Service lines · today") : t("Service lines · {period}", { period: t(PERIODS.find((p) => p.key === period)!.label) })}>
                <div className="-mx-5">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("Service##line")}</TableHead>
                        <TableHead className="text-right">{t("Volume")}</TableHead>
                        <TableHead className="text-right">{t("Share")}</TableHead>
                        <TableHead className="text-right">{t("Count")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {n.lines.map((l) => (
                        <TableRow key={l.line}>
                          <TableCell className="font-semibold">{t(`${l.line}##line`)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatMoney(l.volume, base)}</TableCell>
                          <TableCell className="text-right tabular-nums">{lineTotal ? Math.round((l.volume / lineTotal) * 100) : 0}%</TableCell>
                          <TableCell className="text-right tabular-nums">{l.count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Panel>
            </div>
          </>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
