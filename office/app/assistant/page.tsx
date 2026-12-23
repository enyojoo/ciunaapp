"use client"

import { useCallback, useEffect, useState } from "react"
import { RefreshCw, Sparkles } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { officeFetch } from "@/lib/api-client"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { DetailRow } from "@/components/finance/finance-ui"

type AssistantRequest = {
  id: string
  user_id: string
  request_type: string
  status: string
  payload: Record<string, unknown>
  quote_amount: number | null
  quote_currency: string | null
  admin_notes: string | null
  created_at: string
}

const STATUS_TONE: Record<string, string> = {
  draft: "bg-neutral-surface text-neutral-text",
  submitted: "bg-warning-surface text-warning-text",
  quoted: "bg-primary-tint text-primary-text",
  paid: "bg-success-surface text-success-text",
  in_progress: "bg-primary-tint text-primary-text",
  completed: "bg-success-surface text-success-text",
  cancelled: "bg-neutral-surface text-neutral-text",
}
const label = (s: string) => { const t = s.replace(/_/g, " "); return t.charAt(0).toUpperCase() + t.slice(1) }

const STATUSES = ["draft", "submitted", "quoted", "paid", "in_progress", "completed", "cancelled"] as const

export default function OfficeAssistantQueuePage() {
  const [rows, setRows] = useState<AssistantRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [quoteFor, setQuoteFor] = useState<AssistantRequest | null>(null)
  const [quoteAmount, setQuoteAmount] = useState("")
  const [quoteCurrency, setQuoteCurrency] = useState("USD")
  const [quoting, setQuoting] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const current = rows.find((r) => r.id === openId) ?? null
  const shown = useLastValue(current)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await officeFetch("/api/admin/assistant/requests")
      if (!res.ok) throw new Error("load")
      const j = await res.json()
      setRows((j.requests || []) as AssistantRequest[])
    } catch {
      setError("Could not load Assistant requests.")
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const patchRow = async (id: string, body: Record<string, unknown>) => {
    setActionError(null)
    try {
      const res = await officeFetch(`/api/admin/assistant/requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error("patch")
      await load()
      return true
    } catch {
      setActionError("Could not save the change. Try again.")
      return false
    }
  }

  const openQuote = (r: AssistantRequest) => {
    setQuoteFor(r)
    setQuoteAmount(r.quote_amount?.toString() ?? "")
    setQuoteCurrency(r.quote_currency || "USD")
  }
  const submitQuote = async () => {
    if (!quoteFor) return
    setQuoting(true)
    const ok = await patchRow(quoteFor.id, { status: "quoted", quote_amount: Number(quoteAmount), quote_currency: quoteCurrency.trim() })
    setQuoting(false)
    if (ok) setQuoteFor(null)
  }
  const amountValid = quoteAmount.trim() !== "" && Number.isFinite(Number(quoteAmount)) && Number(quoteAmount) >= 0

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Assistant"
          description="Requests customers send to the Assistant. Set a quote, move the status along and keep notes for the team."
          actions={<Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className={loading ? "animate-spin" : ""} aria-hidden />Refresh</Button>}
        />

        {actionError ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{actionError}</p> : null}

        <Card className="gap-4">
          <CardHeader>
            <CardTitle>Queue</CardTitle>
            <CardDescription>{loading ? "Loading requests" : `${rows.length} ${rows.length === 1 ? "request" : "requests"}`}</CardDescription>
          </CardHeader>
          <CardContent>
            {loading && rows.length === 0 ? (
              <div className="space-y-3" aria-busy="true" aria-label="Loading Assistant requests">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : error ? (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
                <span>{error}</span>
                <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
              </div>
            ) : rows.length === 0 ? (
              <EmptyState icon={Sparkles} title="No Assistant requests yet" hint="Requests appear here when a customer asks the Assistant for help." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Created</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payload</TableHead>
                    <TableHead className="text-right">Quote</TableHead>
                    <TableHead>Admin notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <RecordRow key={r.id} onOpen={() => { setActionError(null); setOpenId(r.id) }}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground align-top">
                        {new Date(r.created_at).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-sm align-top">{r.request_type}</TableCell>
                      <TableCell className="align-top">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[r.status] || "bg-neutral-surface text-neutral-text"}`}>{label(r.status)}</span>
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate align-top font-mono text-xs" title={JSON.stringify(r.payload)}>
                        {JSON.stringify(r.payload)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right align-top text-sm tabular-nums">
                        {r.quote_amount != null ? `${r.quote_amount} ${r.quote_currency || ""}` : "—"}
                      </TableCell>
                      <TableCell className="max-w-[240px] truncate align-top text-sm text-muted-foreground" title={r.admin_notes ?? undefined}>{r.admin_notes || "—"}</TableCell>
                    </RecordRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!quoteFor} onOpenChange={(o) => { if (!o && !quoting) setQuoteFor(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set quote</DialogTitle>
            <DialogDescription>Saving moves the request to Quoted.</DialogDescription>
          </DialogHeader>
          <form id="quote-form" className="grid grid-cols-[1fr_7rem] gap-3" onSubmit={(e) => { e.preventDefault(); if (amountValid && quoteCurrency.trim()) void submitQuote() }}>
            <div className="space-y-1.5">
              <Label htmlFor="quote-amount" className="text-xs text-muted-foreground">Amount</Label>
              <Input id="quote-amount" className="h-10 tabular-nums" inputMode="decimal" autoFocus value={quoteAmount} onChange={(e) => setQuoteAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quote-currency" className="text-xs text-muted-foreground">Currency</Label>
              <Input id="quote-currency" className="h-10" maxLength={3} value={quoteCurrency} onChange={(e) => setQuoteCurrency(e.target.value.toUpperCase())} />
            </div>
            {quoteAmount && !amountValid ? <p className="col-span-2 text-sm text-destructive-text" role="alert">Enter the amount as a number.</p> : null}
            {actionError ? <p className="col-span-2 text-sm text-destructive-text" role="alert">{actionError}</p> : null}
          </form>
          <DialogFooter>
            <Button variant="outline" disabled={quoting} onClick={() => setQuoteFor(null)}>Cancel</Button>
            <Button type="submit" form="quote-form" disabled={quoting || !amountValid || !quoteCurrency.trim()}>{quoting ? "Saving…" : "Save quote"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Sheet
        open={Boolean(current)}
        onOpenChange={(o) => {
          if (o) return
          // notes save on blur, which Escape would otherwise skip
          ;(document.activeElement as HTMLElement | null)?.blur?.()
          setOpenId(null)
        }}
        title={shown ? label(shown.request_type) : "Request"}
        description={shown ? new Date(shown.created_at).toLocaleString() : undefined}
        footer={shown ? (
          <>
            <Select value={shown.status} onValueChange={(v) => void patchRow(shown.id, { status: v })}>
              <SelectTrigger className="mr-auto h-10 w-[160px]" aria-label="Status"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => <SelectItem key={s} value={s}>{label(s)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" className="h-10" onClick={() => openQuote(shown)}>Set quote</Button>
          </>
        ) : null}
      >
        {shown && (
          <div className="space-y-4">
            {actionError ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{actionError}</p> : null}
            <dl className="divide-y">
              <DetailRow label="Status"><span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[shown.status] || "bg-neutral-surface text-neutral-text"}`}>{label(shown.status)}</span></DetailRow>
              <DetailRow label="Quote"><span className="tabular-nums">{shown.quote_amount != null ? `${shown.quote_amount} ${shown.quote_currency || ""}` : "—"}</span></DetailRow>
              <DetailRow label="User"><span className="break-all font-mono text-xs">{shown.user_id}</span></DetailRow>
            </dl>
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-muted-foreground">Payload</h3>
              <pre className="overflow-auto rounded-md bg-muted p-3 text-xs" tabIndex={0} aria-label="Payload">{JSON.stringify(shown.payload, null, 2)}</pre>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assistant-notes">Admin notes</Label>
              <Textarea
                key={shown.id}
                id="assistant-notes"
                rows={4}
                defaultValue={shown.admin_notes || ""}
                onBlur={(e) => {
                  const v = e.target.value
                  if (v === (shown.admin_notes || "")) return
                  void patchRow(shown.id, { admin_notes: v })
                }}
              />
              <p className="text-xs text-muted-foreground">Saved when you leave the field.</p>
            </div>
          </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
