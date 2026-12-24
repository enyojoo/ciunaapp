"use client"

import { useMemo, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/office/page-header"
import { NeedsAction } from "@/components/dashboard/needs-action"
import { useOfficeData } from "@/hooks/use-office-data"
import { useQueues } from "@/lib/office-queues"
import { formatCurrency as formatMoney } from "@/utils/currency"
import { dashboardNumbers, PERIODS, type Period } from "@/lib/dashboard-numbers"
import { cn } from "@/lib/utils"

function Stat({ label, value, delta, down, alert }: { label: string; value: string; delta?: string | null; down?: boolean; alert?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 rounded-2xl p-4", alert ? "bg-primary-tint" : "bg-card")}>
      <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
      <p className="truncate text-[28px] font-bold leading-[34px] tabular-nums" title={value}>{value}</p>
      <p className={cn("min-h-[18px] text-[13px] font-semibold", down ? "text-destructive-text" : "text-success-text")}>{delta}</p>
    </div>
  )
}

/** The OfficeDashboard card: period switch, four numbers, volume by line for seven days, and what needs attention. */
export default function AdminDashboardPage() {
  const { data, loading, error } = useOfficeData()
  const { queues } = useQueues()
  const [period, setPeriod] = useState<Period>("today")
  const base: string = data?.baseCurrency || "NGN"
  const n = useMemo(() => dashboardNumbers(data?.transactions ?? [], base, data?.exchangeRates ?? [], period), [data, base, period])
  const overSla = Object.values(queues).reduce((sum, q) => sum + (q && !q.unavailable ? q.over_sla ?? 0 : 0), 0)
  const max = Math.max(1, ...n.days.map((d) => d.volume))

  const periods = (
    <div role="group" aria-label="Period" className="flex gap-0.5 rounded-[14px] bg-muted p-[3px]">
      {PERIODS.map((p) => (
        <button key={p.key} type="button" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)} className={cn("h-9 whitespace-nowrap rounded-[11px] px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring", period === p.key ? "bg-card text-foreground shadow-[0_1px_3px_rgba(20,22,28,.12)]" : "text-muted-foreground")}>
          {p.label}
        </button>
      ))}
    </div>
  )

  return (
    <OfficeDashboardLayout>
      <div className="space-y-4">
        <PageHeader title="Dashboard" actions={periods} />

        {error && !data ? (
          <p className="flex flex-wrap items-center gap-3 rounded-xl bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>Retry</Button>
          </p>
        ) : loading && !data ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading the dashboard">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[104px] rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label={n.volumeLabel} value={formatMoney(n.volume.now, base)} delta={n.volume.delta} down={n.volume.down} />
              <Stat label="Transfers" value={n.transfers.now.toLocaleString()} delta={n.transfers.delta} down={n.transfers.down} />
              <Stat label="Orders" value={n.orders.now.toLocaleString()} delta={n.orders.delta} down={n.orders.down} />
              <Stat label="Queues over SLA" value={String(overSla)} delta="Target 0" down={overSla > 0} alert={overSla > 0} />
            </div>
            {n.partial ? <p className="text-[13px] text-muted-foreground">Counted from the latest {n.loaded} transactions, so this period may be incomplete.</p> : null}

            <div className="grid items-stretch gap-4 xl:grid-cols-[1.3fr_1fr]">
              <section className="rounded-2xl border bg-card p-5">
                <h2 className="mb-4 text-base font-semibold">Volume by line · last 7 days</h2>
                <ul className="flex h-40 items-end gap-2.5">
                  {n.days.map((d, i) => (
                    <li key={d.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${d.label}: ${formatMoney(d.volume, base)}`}>
                      <span className={cn("w-full rounded-lg", i === n.days.length - 1 ? "bg-ink" : "bg-muted")} style={{ height: `${Math.max(4, (d.volume / max) * 100)}%` }} aria-hidden />
                      <span className="text-[11px] text-muted-foreground">{d.label}</span>
                      <span className="sr-only">{formatMoney(d.volume, base)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                  {n.shares.map((s) => <span key={s.line}>{s.line} {s.percent}%</span>)}
                </p>
              </section>
              <NeedsAction />
            </div>
          </>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
