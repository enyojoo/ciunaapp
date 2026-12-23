"use client"

import { useCallback, useEffect, useState } from "react"
import { ShieldAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { EmptyState } from "@/components/office/empty-state"
import { DetailRow } from "@/components/finance/finance-ui"
import { api, jsonBody, formatDateTime } from "@/components/merchants/merchant-lib"
import { formatMoney } from "@/components/finance/finance-lib"

interface Dispute {
  id: string
  order_id: string
  reason: string
  message: string
  status: string
  resolution: string | null
  refund_id: string | null
  created_at: string
  order: { id: string; public_id: string; line: string; total: number; currency: string; fulfillment_state: string } | null
}

const FILTERS = ["active", "open", "under_review", "resolved", "rejected", "all"]
const words = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, " ")
const tone = (s: string) =>
  `inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${s === "resolved" ? "bg-success-surface text-success-text" : s === "rejected" ? "bg-neutral-surface text-neutral-text" : "bg-warning-surface text-warning-text"}`

/** Customer disputes (orders.manage). Money is returned from the order, not here. */
export function DisputesView({ onOpenOrder }: { onOpenOrder: (orderId: string, disputeId?: string) => void }) {
  const [filter, setFilter] = useState("active")
  const [rows, setRows] = useState<Dispute[] | null>(null)
  const [available, setAvailable] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [resolution, setResolution] = useState("")
  const [busy, setBusy] = useState(false)
  const [decideError, setDecideError] = useState<string | null>(null)
  const open = rows?.find((r) => r.id === openId) ?? null
  const d = useLastValue(open)

  const load = useCallback(async () => {
    setError(null)
    const r = await api<{ available: boolean; disputes: Dispute[] }>(`/api/admin/marketplace/disputes?status=${filter}`)
    if (r.ok) { setRows(r.data.disputes || []); setAvailable(r.data.available !== false) }
    else { setRows([]); setError(r.error) }
  }, [filter])
  useEffect(() => { void load() }, [load])

  const act = async (action: "review" | "resolve" | "reject") => {
    if (!open) return
    setBusy(true); setDecideError(null)
    const r = await api(`/api/admin/marketplace/disputes/${open.id}`, jsonBody("POST", { action, ...(action === "review" ? {} : { resolution: resolution.trim() }) }))
    setBusy(false)
    if (!r.ok) { setDecideError(r.error); void load(); return }
    if (action !== "review") setOpenId(null)
    await load()
  }

  const active = d && ["open", "under_review"].includes(d.status)
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="dispute-filter" className="block text-xs text-muted-foreground">Status</label>
        <Select value={filter} onValueChange={(v) => { setFilter(v); setRows(null) }}>
          <SelectTrigger id="dispute-filter" className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{FILTERS.map((f) => <SelectItem key={f} value={f}>{words(f)}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {error ? (
        <p role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
          <span>{error}</span><Button variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
        </p>
      ) : null}
      {!available ? (
        <p role="status" className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">Disputes are not switched on yet: their database update has not been run.</p>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          {rows === null ? (
            <div className="p-4" aria-busy="true" aria-label="Loading disputes"><Skeleton className="h-10 w-full" /></div>
          ) : rows.length === 0 ? (
            error ? null : <EmptyState icon={ShieldAlert} title="No disputes here" hint="A customer's dispute on an order appears here." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead className="text-right">Order total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Opened</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <RecordRow key={r.id} onOpen={() => { setResolution(""); setDecideError(null); setOpenId(r.id) }}>
                    <TableCell className="font-mono text-xs">{r.order?.public_id ?? "-"}</TableCell>
                    <TableCell>{words(r.reason)}</TableCell>
                    <TableCell className="max-w-[20rem] truncate text-muted-foreground" title={r.message}>{r.message}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">{formatMoney(r.order?.total, r.order?.currency)}</TableCell>
                    <TableCell><span className={tone(r.status)}>{words(r.status)}</span></TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.created_at)}</TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}
      <Sheet
        open={!!open}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        size="lg"
        title={d ? `Dispute on ${d.order?.public_id ?? "order"}` : "Dispute"}
        description={d ? formatDateTime(d.created_at) : undefined}
        bodyClassName="space-y-4"
        footer={d ? (
          <>
            {d.order ? <Button variant="outline" className="mr-auto" onClick={() => { setOpenId(null); onOpenOrder(d.order_id, active ? d.id : undefined) }}>Open order</Button> : null}
            {d.status === "open" ? <Button variant="outline" disabled={busy} onClick={() => void act("review")}>Start review</Button> : null}
            {active ? <Button variant="outline" disabled={busy || resolution.trim().length < 5} onClick={() => void act("reject")}>Reject dispute</Button> : null}
            {active ? <Button disabled={busy || resolution.trim().length < 5} onClick={() => void act("resolve")}>Resolve</Button> : null}
          </>
        ) : null}
      >
        {d ? (
          <>
            {decideError ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{decideError}</p> : null}
            <dl className="divide-y">
              <DetailRow label="Status"><span className={tone(d.status)}>{words(d.status)}</span></DetailRow>
              <DetailRow label="Reason">{words(d.reason)}</DetailRow>
              <DetailRow label="Customer wrote"><span className="whitespace-pre-wrap">{d.message}</span></DetailRow>
              <DetailRow label="Order total">{formatMoney(d.order?.total, d.order?.currency)}</DetailRow>
              <DetailRow label="Refund">{d.refund_id ? "A refund is linked to this dispute." : "None yet"}</DetailRow>
              {d.resolution ? <DetailRow label="Resolution"><span className="whitespace-pre-wrap">{d.resolution}</span></DetailRow> : null}
            </dl>
            {active ? (
              <div className="space-y-1.5">
                <Label htmlFor="dispute-resolution">Resolution (the customer sees this)</Label>
                <Textarea id="dispute-resolution" rows={4} maxLength={2000} value={resolution} onChange={(e) => setResolution(e.target.value)} />
                <p className="text-xs text-muted-foreground">To return money, open the order and create the refund there.</p>
              </div>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </div>
  )
}
