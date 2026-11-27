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
            {loading ? (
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
                    <TableHead className="min-w-[280px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id}>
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
                      <TableCell className="space-y-3 align-top">
                        <div className="flex flex-wrap gap-2">
                          <Select
                            value={r.status}
                            onValueChange={(v) => void patchRow(r.id, { status: v })}
                          >
                            <SelectTrigger className="h-10 w-[150px]" aria-label="Status">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STATUSES.map((s) => (
                                <SelectItem key={s} value={s}>
                                  {label(s)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button variant="outline" className="h-10" onClick={() => openQuote(r)}>
                            Set quote
                          </Button>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`notes-${r.id}`} className="text-xs text-muted-foreground">Admin notes</Label>
                          <Textarea
                            id={`notes-${r.id}`}
                            className="min-h-[52px] text-xs"
                            defaultValue={r.admin_notes || ""}
                            onBlur={(e) => {
                              const v = e.target.value
                              if (v === (r.admin_notes || "")) return
                              void patchRow(r.id, { admin_notes: v })
                            }}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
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
    </OfficeDashboardLayout>
  )
}
