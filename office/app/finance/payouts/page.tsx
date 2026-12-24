"use client"

import { useCallback, useEffect, useState } from "react"
import { Wallet } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { RelativeAge } from "@/components/merchants/relative-age"
import { FinanceStatusBadge, StatTile, VerifiedBadge } from "@/components/finance/finance-ui"
import { PayoutPanel, payoutNet, rowVerified } from "@/components/finance/payout-panel"
import { SavedViews, type ViewFilters } from "@/components/office/saved-views"
import { refreshQueues } from "@/lib/office-queues"
import { fapi, formatDateTime, formatMoney, kindLabel, type PayoutRow } from "@/components/finance/finance-lib"

const PAGE = 50
/** The most the list route returns in one call; the run totals need every open payout. */
const RUN_LIMIT = 200
const TABS = [
  { value: "open", label: "Open" },
  { value: "paid", label: "Paid" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
]

export default function PayoutsPage() {
  const [tab, setTab] = useState("open")
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<PayoutRow[]>([])
  const [total, setTotal] = useState(0)
  const [openCount, setOpenCount] = useState<number | null>(null)
  const [run, setRun] = useState<{ rows: PayoutRow[]; total: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<PayoutRow | null>(null)

  const loadRun = useCallback(async () => {
    const res = await fapi<{ payouts: PayoutRow[]; total: number }>(`/api/admin/payouts?limit=${RUN_LIMIT}`)
    if (res.ok) { setOpenCount(res.data.total); setRun({ rows: res.data.payouts || [], total: res.data.total }) }
    else setRun(null)
  }, [])

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const p = new URLSearchParams({ limit: String(PAGE), offset: String(offset) })
    if (tab !== "open") p.set("status", tab)
    const res = await fapi<{ payouts: PayoutRow[]; total: number }>(`/api/admin/payouts?${p}`)
    if (res.ok) {
      setRows(res.data.payouts); setTotal(res.data.total)
      if (tab === "open") setOpenCount(res.data.total)
    } else setError(res.error)
    setLoading(false)
  }, [tab, offset])

  useEffect(() => { load() }, [load])

  // deep link from search: /finance/payouts?id=<payout id> opens that payout
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id")
    if (!id) return
    fapi<{ payouts: PayoutRow[] }>(`/api/admin/payouts?id=${encodeURIComponent(id)}`).then((r) => { if (r.ok && r.data.payouts[0]) setSelected(r.data.payouts[0]) })
  }, [])
  useEffect(() => { void loadRun() }, [loadRun])

  const changed = () => { load(); void loadRun(); void refreshQueues() }
  const dateCol = tab === "paid" ? "Paid" : tab === "open" ? "Requested" : "Decided"

  // totals only when every open payout is in hand; one figure per currency, never added across currencies
  const whole = run && run.total <= run.rows.length ? run.rows : null
  const sums = new Map<string, number>()
  for (const r of whole || []) sums.set(r.currency, (sums.get(r.currency) || 0) + payoutNet(r))

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Payouts" description="Review merchant payout requests, then pay them out by bank transfer or SBP and record the reference." />

        {run && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(2,minmax(0,max-content))]">
            <StatTile
              label="Run total"
              value={!whole ? "-" : sums.size === 0 ? "0" : [...sums].map(([currency, v]) => <span key={currency} className="block">{formatMoney(v, currency)}</span>)}
              note={whole ? "Net payable, open payouts" : `More than ${RUN_LIMIT} open payouts: no total`}
            />
            <StatTile label="Merchants" value={whole ? new Set(whole.map((r) => r.merchant_id)).size : "-"} note="With an open payout" />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-full overflow-x-auto">
            <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0) }}>
              <TabsList>
                {TABS.map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>
                    {t.label}{t.value === "open" && openCount !== null ? ` (${openCount})` : ""}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <SavedViews scope="payouts" current={{ tab } as ViewFilters} onApply={(f) => { setTab(TABS.some((t) => t.value === f.tab) ? String(f.tab) : "open"); setOffset(0) }} />
        </div>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" className="h-9" onClick={load}>Retry</Button>
          </div>
        )}

        <Card className="overflow-hidden">
          <div className="max-h-[calc(100vh-20rem)] min-h-40 overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead className="min-w-44">Merchant</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Fees</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>{tab === "open" ? "Age" : dateCol}</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && rows.length === 0 && Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`sk${i}`}><TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                ))}
                {rows.map((r) => {
                  const m = r.method_snapshot || {}
                  const when = tab === "paid" ? r.paid_at : r.decided_at
                  return (
                    <TableRow key={r.id} tabIndex={0} className="cursor-pointer" data-state={selected?.id === r.id ? "selected" : undefined} onClick={() => setSelected(r)}
                      onKeyDown={(e) => { if (e.key === "Enter") setSelected(r) }}>
                      <TableCell>
                        <div className="font-medium" title={r.merchants?.display_name || undefined}>{r.merchants?.display_name || "Merchant"}</div>
                        <div className="text-xs text-muted-foreground">{r.merchants?.country}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatMoney(r.amount, r.currency)}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{formatMoney(r.fee, r.currency)}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatMoney(payoutNet(r), r.currency)}</TableCell>
                      <TableCell>
                        <div className="whitespace-nowrap text-sm">{kindLabel(m.kind)}{m.last4 ? ` ****${m.last4}` : ""}</div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{m.label}{rowVerified(r) !== undefined ? <VerifiedBadge verified={!!rowVerified(r)} /> : null}</div>
                      </TableCell>
                      <TableCell>
                        {tab === "open"
                          ? <RelativeAge iso={r.requested_at} warn limitHours={48} />
                          : <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(when || r.requested_at)}</span>}
                      </TableCell>
                      <TableCell><FinanceStatusBadge status={r.status} /></TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            {!loading && rows.length === 0 && !error && (
              <EmptyState
                icon={Wallet}
                title={tab === "open" ? "No payouts are waiting" : "No payouts in this tab yet"}
                hint={tab === "open" ? "Requests from merchants appear here." : undefined}
              />
            )}
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="tabular-nums">{total === 0 ? "0 payouts" : `${offset + 1}-${Math.min(offset + PAGE, total)} of ${total}`}</span>
          <div className="flex gap-2">
            <Button variant="outline" className="h-10" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
            <Button variant="outline" className="h-10" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>Next</Button>
          </div>
        </div>
      </div>

      <PayoutPanel payout={selected} onClose={() => setSelected(null)} onChanged={changed} />
    </OfficeDashboardLayout>
  )
}
