"use client"

import { useCallback, useEffect, useState } from "react"
import { Download, Wallet } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { usePermissions } from "@/lib/permissions"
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
import { fapi, formatDateTime, formatMoney, isHeld, jsonBody, kindLabel, type PayoutRow } from "@/components/finance/finance-lib"
import { t, tn } from "@/lib/i18n"

const PAGE = 50
/** The most the list route returns in one call; the run totals need every open payout. */
const RUN_LIMIT = 200
const TABS = [
  { value: "open", label: "Open" },
  { value: "paid", label: "Paid" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
]

/** A CSV cell that a spreadsheet will not run as a formula. */
const csvCell = (v: unknown) => {
  const s = String(v ?? "")
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
}

export default function PayoutsPage() {
  const canFinance = usePermissions().can("finance.manage")
  const [picked, setPicked] = useState<string[]>([])
  const [confirming, setConfirming] = useState(false)
  const [working, setWorking] = useState(false)
  const [tab, setTab] = useState("open")
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<PayoutRow[]>([])
  const [total, setTotal] = useState(0)
  const [openCount, setOpenCount] = useState<number | null>(null)
  const [run, setRun] = useState<{ rows: PayoutRow[]; total: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<PayoutRow | null>(null)
  const [holdsAvailable, setHoldsAvailable] = useState(false)

  const loadRun = useCallback(async () => {
    const res = await fapi<{ payouts: PayoutRow[]; total: number; holdsAvailable?: boolean }>(`/api/admin/payouts?limit=${RUN_LIMIT}`)
    if (res.ok) { setHoldsAvailable(res.data.holdsAvailable === true); setOpenCount(res.data.total); setRun({ rows: res.data.payouts || [], total: res.data.total }) }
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
  useEffect(() => { setPicked([]) }, [tab, offset])
  const approvable = tab === "open" && canFinance ? rows.filter((r) => r.status === "requested" && !isHeld(r)) : []
  const chosen = approvable.filter((r) => picked.includes(r.id))

  /** One at a time through the same audited decision as the panel; a refused payout stays in the list with its reason. */
  const approveChosen = async () => {
    setWorking(true); setError(null)
    const refused: string[] = []
    for (const r of chosen) {
      const res = await fapi(`/api/admin/payouts/${r.id}`, jsonBody("POST", { action: "approve" }))
      if (!res.ok) refused.push(`${r.merchants?.display_name || t("Merchant")}: ${res.error}`)
    }
    setWorking(false); setConfirming(false); setPicked([])
    changed()
    if (refused.length) setError(refused.join(" · "))
  }

  const exportCsv = async () => {
    const p = new URLSearchParams({ limit: String(RUN_LIMIT) })
    if (tab !== "open") p.set("status", tab)
    const res = await fapi<{ payouts: PayoutRow[] }>(`/api/admin/payouts?${p}`)
    if (!res.ok) return setError(res.error)
    const head = ["id", "merchant", "country", "currency", "gross", "fee", "net", "status", "hold_reason", "method", "last4", "requested_at", "decided_at", "paid_at"]
    const lines = res.data.payouts.map((r) =>
      [r.id, r.merchants?.display_name, r.merchants?.country, r.currency, r.amount, r.fee, payoutNet(r), r.status, isHeld(r) ? r.hold?.reason : "", r.method_snapshot?.kind, r.method_snapshot?.last4, r.requested_at, r.decided_at, r.paid_at].map(csvCell).join(","),
    )
    const url = URL.createObjectURL(new Blob(["\uFEFF" + [head.join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `payouts-${tab}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }
  const dateCol = tab === "paid" ? t("Paid") : tab === "open" ? t("Requested") : t("Decided")

  // totals only when every open payout is in hand; one figure per currency, never added across currencies
  const whole = run && run.total <= run.rows.length ? run.rows : null
  const sums = new Map<string, number>()
  for (const r of whole || []) sums.set(r.currency, (sums.get(r.currency) || 0) + payoutNet(r))

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Payouts")}
          description={t("Review merchant payout requests, then pay them out by bank transfer or SBP and record the reference.")}
          actions={
            <>
              {chosen.length ? <Button onClick={() => setConfirming(true)}>{t("Approve selected ({n})", { n: chosen.length })}</Button> : null}
              <Button variant="outline" onClick={() => void exportCsv()} disabled={total === 0}><Download className="size-4" aria-hidden />{t("Export CSV")}</Button>
            </>
          }
        />

        {run && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(3,minmax(0,max-content))]">
            <StatTile
              label={t("Run total")}
              value={!whole ? "-" : sums.size === 0 ? "0" : [...sums].map(([currency, v]) => <span key={currency} className="block">{formatMoney(v, currency)}</span>)}
              note={whole ? t("Net payable, open payouts") : t("More than {limit} open payouts: no total", { limit: RUN_LIMIT })}
            />
            <StatTile label={t("Merchants")} value={whole ? new Set(whole.map((r) => r.merchant_id)).size : "-"} note={t("With an open payout")} />
            {holdsAvailable ? <StatTile label={t("On hold")} value={whole ? whole.filter(isHeld).length : "-"} note={t("Waiting for a release note")} /> : null}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-full overflow-x-auto">
            <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0) }}>
              <TabsList>
                {TABS.map((item) => (
                  <TabsTrigger key={item.value} value={item.value}>
                    {t(item.label)}{item.value === "open" && openCount !== null ? ` (${openCount})` : ""}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <SavedViews scope="payouts" current={{ tab } as ViewFilters} onApply={(f) => { setTab(TABS.some((item) => item.value === f.tab) ? String(f.tab) : "open"); setOffset(0) }} />
        </div>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" className="h-9" onClick={load}>{t("Retry")}</Button>
          </div>
        )}

        <Card className="overflow-hidden">
          <div className="max-h-[calc(100vh-20rem)] min-h-40 overflow-auto">
            <Table columns="payouts">
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  {approvable.length ? (
                    <TableHead className="w-10">
                      <Checkbox aria-label={t("Select all")} checked={chosen.length === approvable.length} onCheckedChange={(v) => setPicked(v ? approvable.map((r) => r.id) : [])} />
                    </TableHead>
                  ) : null}
                  <TableHead className="min-w-44">{t("Merchant")}</TableHead>
                  <TableHead className="text-right">{t("Gross")}</TableHead>
                  <TableHead className="text-right">{t("Fees")}</TableHead>
                  <TableHead className="text-right">{t("Net")}</TableHead>
                  <TableHead>{t("Method")}</TableHead>
                  <TableHead>{tab === "open" ? t("Age") : dateCol}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && rows.length === 0 && Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`sk${i}`}><TableCell colSpan={8}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                ))}
                {rows.map((r) => {
                  const m = r.method_snapshot || {}
                  const when = tab === "paid" ? r.paid_at : r.decided_at
                  return (
                    <TableRow key={r.id} tabIndex={0} className="cursor-pointer" data-state={selected?.id === r.id ? "selected" : undefined} onClick={() => setSelected(r)}
                      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) setSelected(r) }}>
                      {approvable.length ? (
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          {r.status === "requested" && !isHeld(r) ? (
                            <Checkbox aria-label={t("Select {name}", { name: r.merchants?.display_name || t("Merchant") })} checked={picked.includes(r.id)} onCheckedChange={(v) => setPicked((all) => (v ? [...all, r.id] : all.filter((x) => x !== r.id)))} />
                          ) : null}
                        </TableCell>
                      ) : null}
                      <TableCell>
                        <div className="font-medium" title={r.merchants?.display_name || undefined}>{r.merchants?.display_name || t("Merchant")}</div>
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
                      <TableCell><FinanceStatusBadge status={isHeld(r) ? "on_hold" : r.status} /></TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            {!loading && rows.length === 0 && !error && (
              <EmptyState
                icon={Wallet}
                title={tab === "open" ? t("No payouts are waiting") : t("No payouts in this tab yet")}
                hint={tab === "open" ? t("Requests from merchants appear here.") : undefined}
              />
            )}
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="tabular-nums">{total === 0 ? t("0 payouts") : t("{from}-{to} of {total}", { from: offset + 1, to: Math.min(offset + PAGE, total), total })}</span>
          <div className="flex gap-2">
            <Button variant="outline" className="h-10" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t("Previous")}</Button>
            <Button variant="outline" className="h-10" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>{t("Next")}</Button>
          </div>
        </div>
      </div>

      <AlertDialog open={confirming} onOpenChange={(o) => { if (!working) setConfirming(o) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tn(chosen.length, "Approve {n} payout?", "Approve {n} payouts?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {[...chosen.reduce((m, r) => m.set(r.currency, (m.get(r.currency) || 0) + payoutNet(r)), new Map<string, number>())].map(([currency, v]) => formatMoney(v, currency)).join(" + ")}
              {" · "}{t("Approving does not send money. Each one still has to be marked as paid.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={working} onClick={(e) => { e.preventDefault(); void approveChosen() }}>{t("Approve")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PayoutPanel payout={selected} holdsAvailable={holdsAvailable} onClose={() => setSelected(null)} onChanged={changed} />
    </OfficeDashboardLayout>
  )
}
