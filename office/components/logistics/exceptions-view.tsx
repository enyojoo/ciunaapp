"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { CheckCircle2 } from "lucide-react"
import { EmptyState } from "@/components/office/empty-state"
import { DecisionDialog } from "@/components/merchants/decision-dialog"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { ErrorBanner } from "@/components/finance/finance-ui"
import { InternalNote } from "./internal-note"
import { EXCEPTION_LABEL, ageText, normalizeLogistics, type ExceptionKind, type LogisticsData, type LogisticsException } from "./logistics-lib"

const CHIPS: Array<{ key: "all" | ExceptionKind; label: string }> = [
  { key: "all", label: "All" },
  { key: "delivery_not_arranged", label: "Delivery not arranged" },
  { key: "not_collected", label: "Not collected" },
  { key: "slot_conflict", label: "Slot conflict" },
]

/** What the panel says about the automatic next step. None of these cancels on its own. */
const NEXT_STEP = (k: ExceptionKind, d: LogisticsData) =>
  k === "delivery_not_arranged"
    ? `The seller gets a nudge ${d.nudgeAfterHours} hours after accepting. Nothing cancels automatically.`
    : k === "not_collected"
      ? `Shown ${d.notCollectedGraceMinutes} minutes after the slot ends. The seller completes or cancels; nothing cancels automatically. The refund policy for uncollected orders is not confirmed.`
      : "More paid orders than the point's capacity, usually after the seller lowered it. Nothing changes automatically."

export function ExceptionsView({ onOpenOrder }: { onOpenOrder: (id: string) => void }) {
  const [data, setData] = useState<LogisticsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [chip, setChip] = useState<"all" | ExceptionKind>("all")
  const [sel, setSel] = useState<LogisticsException | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await api("/api/admin/marketplace/logistics")
    if (res.ok) setData(normalizeLogistics(res.data))
    else setError(res.error)
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const rows = (data?.exceptions || []).filter((e) => chip === "all" || e.kind === chip)
  const count = (k: ExceptionKind) => (data?.exceptions || []).filter((e) => e.kind === k).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Exception type">
        {CHIPS.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={chip === c.key}
            onClick={() => setChip(c.key)}
            className={`h-9 rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${chip === c.key ? "border-primary bg-primary-tint text-primary-text" : "border-border bg-card text-muted-foreground hover:bg-muted/50"}`}
          >
            {c.label}{data ? ` · ${c.key === "all" ? data.exceptions.length : count(c.key)}` : ""}
          </button>
        ))}
        <Button variant="outline" className="ml-auto" onClick={() => void load()}>Refresh</Button>
      </div>
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorBanner message={error} />
          <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className={`gap-0 overflow-hidden py-0 ${sel ? "lg:col-span-2" : "lg:col-span-3"}`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Merchant</TableHead>
                <TableHead className="text-right">Waiting</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                [0, 1, 2].map((i) => (
                  <TableRow key={i}><TableCell colSpan={4}><Skeleton className="h-5 w-full" /></TableCell></TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow className="hover:bg-transparent"><TableCell colSpan={4} className="p-0"><EmptyState icon={CheckCircle2} title={error ? "Could not load exceptions" : chip === "all" ? "No delivery or pickup exceptions" : "No exceptions of this type"} hint={error ? "Retry to load them again." : "Orders with a delivery or pickup problem appear here."} /></TableCell></TableRow>
              ) : (
                rows.map((e) => (
                  <TableRow
                    key={`${e.orderId}-${e.kind}`}
                    tabIndex={0}
                    aria-selected={sel?.orderId === e.orderId && sel.kind === e.kind}
                    className={`cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${sel?.orderId === e.orderId && sel.kind === e.kind ? "bg-muted" : ""}`}
                    onClick={() => setSel(e)}
                    onKeyDown={(ev) => { if (ev.key === "Enter") setSel(e) }}
                  >
                    <TableCell><span className="font-medium">{e.publicId}</span><span className="block max-w-xs truncate text-xs text-muted-foreground">{e.title}</span></TableCell>
                    <TableCell><span className="inline-flex whitespace-nowrap rounded-full bg-warning-surface px-2.5 py-0.5 text-xs font-medium text-warning-text">{EXCEPTION_LABEL[e.kind] || e.kind}</span></TableCell>
                    <TableCell><Link href={`/merchants/${e.merchantId}`} className="rounded-sm text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={(ev) => ev.stopPropagation()}>Merchant</Link></TableCell>
                    <TableCell className="text-right tabular-nums">{ageText(e.since)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
        {sel && data && <ExceptionPanel key={`${sel.orderId}-${sel.kind}`} item={sel} data={data} onClose={() => setSel(null)} onOpenOrder={onOpenOrder} onChanged={() => void load()} />}
      </div>
    </div>
  )
}

function ExceptionPanel({ item, data, onClose, onOpenOrder, onChanged }: { item: LogisticsException; data: LogisticsData; onClose: () => void; onOpenOrder: (id: string) => void; onChanged: () => void }) {
  const [detail, setDetail] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    void api(`/api/admin/marketplace/orders/${item.orderId}`).then((r) => {
      if (!live) return
      if (r.ok) setDetail(r.data)
      else setError(r.error)
    })
    return () => { live = false }
  }, [item.orderId])

  const o = detail?.order
  const cancel = async (reason: string) => {
    setBusy(true)
    setError(null)
    const r = await api(`/api/admin/marketplace/orders/${item.orderId}/actions`, jsonBody("POST", { action: "cancel", reason, note: reason }))
    setBusy(false)
    if (!r.ok) { setError(r.error); return }
    setCancelling(false)
    onChanged()
    onClose()
  }

  return (
    <Card className="gap-3 p-4 text-sm lg:sticky lg:top-4 lg:self-start">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-mono text-base font-semibold">{item.publicId}</h2>
          <p className="text-muted-foreground">{item.title}</p>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
      </div>
      <p className="rounded-md bg-warning-surface px-3 py-2 text-warning-text" role="status">
        <strong>{EXCEPTION_LABEL[item.kind]}</strong> · waiting {ageText(item.since)}. {NEXT_STEP(item.kind, data)}
      </p>
      {error && <ErrorBanner message={error} />}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => onOpenOrder(item.orderId)}>Open order</Button>
        <Button size="sm" variant="outline" asChild><Link href={`/merchants/${item.merchantId}`}>Open merchant</Link></Button>
        {o?.canCancel && <Button size="sm" variant="destructive" onClick={() => setCancelling(true)}>Cancel order</Button>}
      </div>
      {!o ? (
        !error && <div className="space-y-2" aria-busy="true" aria-label="Loading the order"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
      ) : o.canCancel ? (
        <p className="text-xs text-muted-foreground">Cancel works before the seller accepts. The buyer is refunded through the existing refund queue.</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          This order is {String(o.fulfillment_state).replace(/_/g, " ")}, so it cannot be cancelled from here. Refunds of accepted orders go through the existing exception and refund path: open the order, then use Refund pending and Record external refund completed there.
        </p>
      )}
      <InternalNote orderId={item.orderId} />
      <p className="text-xs text-muted-foreground">Office has no link to the order chat yet.</p>
      <DecisionDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel ${item.publicId}`}
        description="The reason is saved on the order and in the audit trail. If the buyer already paid, a refund is created."
        confirmLabel="Cancel order"
        destructive
        minLength={3}
        templates={false}
        busy={busy}
        error={error}
        onConfirm={cancel}
      />
    </Card>
  )
}
