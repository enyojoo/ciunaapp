"use client"

import { t, tn } from "@/lib/i18n"
import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Truck } from "lucide-react"
import { EmptyState } from "@/components/office/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ErrorBanner } from "@/components/finance/finance-ui"
import { api } from "@/components/merchants/merchant-lib"
import { checkoutDrop, normalizeLogistics, type LogisticsData } from "./logistics-lib"

const iso = (d: Date) => d.toISOString().slice(0, 10)
const pct = (num: number, den: number) => (den > 0 ? `${Math.round((num / den) * 1000) / 10}%` : "—")

function Tile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="gap-0 p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </Card>
  )
}

/** Logistics tab: the numbers that inform the go or no-go on courier integration. No money here, so no currency switch. */
export function LogisticsAnalytics({ days }: { days: number }) {
  const [data, setData] = useState<LogisticsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const to = new Date()
    const from = new Date(Date.now() - (days - 1) * 86400000)
    const res = await api(`/api/admin/marketplace/logistics?from=${iso(from)}&to=${iso(to)}`)
    if (res.ok) setData(normalizeLogistics(res.data))
    else setError(res.error)
    setLoading(false)
  }, [days])
  useEffect(() => { void load() }, [load])

  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <ErrorBanner message={error} />
        <Button size="sm" variant="outline" onClick={() => void load()}>{t("Retry")}</Button>
      </div>
    )
  }
  if (loading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label={t("Loading analytics")}>
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
      </div>
    )
  }

  const s = data.stats
  const o = s?.orders
  const total = o ? o.pickup + o.deliveryRequest + o.zoneDelivery : 0
  const closedPickups = s ? s.collected + s.notCollected : 0
  const mix = [
    { key: "Pickup", n: o?.pickup ?? 0, cls: "bg-primary text-primary-foreground" },
    { key: "Delivery request", n: o?.deliveryRequest ?? 0, cls: "bg-primary-tint text-primary-text" },
    { key: "Zone delivery", n: o?.zoneDelivery ?? 0, cls: "bg-neutral-surface text-neutral-text" },
  ]
  const none = { started: 0, placed: 0 }
  const funnel = s?.checkout ?? { pickup: none, deliveryRequest: none, zoneDelivery: none }
  const waiting = s?.deliveryRequestsWaiting ?? 0
  const arranged = s?.deliveryRequestsArranged ?? 0

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label={t("Delivery request share")} value={pct(o?.deliveryRequest ?? 0, total)} hint={t("{count} of {total} paid Food and Mart orders", { count: o?.deliveryRequest ?? 0, total })} />
        <Tile label={t("Median time paid to arranged")} value={s?.medianMinutesToArranged == null ? "—" : t("{m} min", { m: s.medianMinutesToArranged })} hint={tn(arranged, "{n} delivery requests arranged", "{n} delivery requests arranged")} />
        <Tile label={t("Uncollected rate")} value={pct(s?.notCollected ?? 0, closedPickups)} hint={t("{count} not collected of {total} pickups that ended", { count: s?.notCollected ?? 0, total: closedPickups })} />
        <Tile
          label={t("Checkout drop, delivery request")}
          value={pct(checkoutDrop(funnel.deliveryRequest), funnel.deliveryRequest.started)}
          hint={t("{started} buyers opened checkout with it, {placed} placed an order (approximate)", { started: funnel.deliveryRequest.started, placed: funnel.deliveryRequest.placed })}
        />
      </div>

      <Card className="gap-3 p-4">
        <h2 className="text-base font-semibold">{t("Way of receiving")}</h2>
        {total === 0 ? (
          <EmptyState icon={Truck} title={t("No paid pickup or delivery orders")} hint={t("The split appears once orders are paid in this period.")} className="py-6" />
        ) : (
          <>
            <div role="img" aria-label={t("Share of orders: {list}", { list: mix.map((m) => `${t(m.key)} ${pct(m.n, total)}`).join(", ") })} className="flex h-8 overflow-hidden rounded-md">
              {mix.filter((m) => m.n > 0).map((m) => (
                <div key={m.key} className={`${m.cls} flex items-center px-2 text-xs`} style={{ width: `${(m.n / total) * 100}%` }}>
                  <span className="min-w-0 break-words">{t(m.key)} {pct(m.n, total)}</span>
                </div>
              ))}
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>{t("Way of receiving")}</TableHead><TableHead className="text-right">{t("Orders")}</TableHead><TableHead className="text-right">{t("Share")}</TableHead></TableRow></TableHeader>
              <TableBody>
                {mix.map((m) => (
                  <TableRow key={m.key}><TableCell>{t(m.key)}</TableCell><TableCell className="text-right tabular-nums">{m.n}</TableCell><TableCell className="text-right tabular-nums">{pct(m.n, total)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </Card>

      <Card className="gap-3 p-4">
        <div>
          <h2 className="text-base font-semibold">{t("Checkout funnel")}</h2>
          <p className="text-xs text-muted-foreground">{t("Buyers who opened checkout with each way of receiving, against buyers who placed an order with it. Approximate: a buyer who placed one order and abandoned another counts as placed.")}</p>
        </div>
        <Table>
          <TableHeader><TableRow><TableHead>{t("Way of receiving")}</TableHead><TableHead className="text-right">{t("Opened checkout")}</TableHead><TableHead className="text-right">{t("Placed an order")}</TableHead><TableHead className="text-right">{t("Drop")}</TableHead></TableRow></TableHeader>
          <TableBody>
            {([["Pickup", funnel.pickup], ["Delivery request", funnel.deliveryRequest], ["Zone delivery", funnel.zoneDelivery]] as const).map(([label, c]) => (
              <TableRow key={label}>
                <TableCell>{t(label)}</TableCell>
                <TableCell className="text-right tabular-nums">{c.started}</TableCell>
                <TableCell className="text-right tabular-nums">{c.placed}</TableCell>
                <TableCell className="text-right tabular-nums">{pct(checkoutDrop(c), c.started)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Card className="gap-2 p-4 text-sm">
        <h2 className="text-base font-semibold">{t("Signals")}</h2>
        <ul className="space-y-1">
          <li>{tn(waiting, "{n} delivery request waiting for the seller to arrange a carrier.", "{n} delivery requests waiting for the seller to arrange a carrier.")}</li>
          <li>{tn(data.exceptions.length, "{n} open exception (delivery not arranged, not collected, slot conflict).", "{n} open exceptions (delivery not arranged, not collected, slot conflict).")}</li>
        </ul>
        <p className="pt-2 text-muted-foreground">
          {t("These numbers inform the go or no-go on courier integration. Thresholds are not set; the numbers are inputs, not a verdict. Delivery-related support requests and time to arranged by carrier are not available yet.")}
        </p>
      </Card>
    </div>
  )
}
