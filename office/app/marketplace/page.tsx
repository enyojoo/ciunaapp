"use client"
import { useEffect, useRef, useState } from "react"
import { ClipboardList, AlertTriangle, RefreshCw } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { officeFetch } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { formatDateTime } from "@/components/merchants/merchant-lib"
import { formatMoney } from "@/components/finance/finance-lib"
import { cn } from "@/lib/utils"
import { MarketplaceCatalog } from "@/components/hub/marketplace-catalog"
import { ExceptionsView } from "@/components/logistics/exceptions-view"
import { OrderLogistics } from "@/components/logistics/order-logistics"
import { InternalNote } from "@/components/logistics/internal-note"
import { modeLabel, slotText } from "@/components/logistics/logistics-lib"
const QUEUES = ["all", "review", "acceptance", "fulfillment", "exceptions", "refunds", "overdue"]
const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)
const words = (v: string) => cap(String(v).replace(/_/g, " "))
/** Status pills always carry text, colour only supports it. */
const pill = (tone: "success" | "warning" | "neutral" | "destructive") =>
  cn(
    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
    tone === "success" && "bg-success-surface text-success-text",
    tone === "warning" && "bg-warning-surface text-warning-text",
    tone === "destructive" && "bg-destructive-surface text-destructive-text",
    tone === "neutral" && "bg-neutral-surface text-neutral-text",
  )
const payTone = (v: string) => (v === "paid" ? "success" : v === "failed" ? "destructive" : "warning")
const fulfilTone = (v: string) => (v === "fulfilled" ? "success" : v === "cancelled" ? "destructive" : "neutral")

/** Names for the pickup and delivery request events on the timeline. */
const EVENT_LABEL: Record<string, string> = {
  ready: "Ready for pickup",
  handed_over: "Handed over",
  delivery_arranged: "Delivery arranged",
  delivery_updated: "Delivery updated",
  note: "Internal note",
}
export default function MarketplaceOperations() {
  const [data, setData] = useState<any>({ orders: [], jobs: [] }),
    [selected, setSelected] = useState<any>(null),
    [error, setError] = useState(""),
    [queue, setQueue] = useState("all"),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [digital, setDigital] = useState(""),
    [reference, setReference] = useState(""),
    [assignedTo, setAssignedTo] = useState(""),
    [tab, setTab] = useState("orders"),
    [mode, setMode] = useState(""),
    [slotDay, setSlotDay] = useState("")
  const detailRef = useRef<HTMLElement | null>(null)
  async function api(path: string, body?: unknown) {
    const r = await officeFetch(path, body ? { method: "POST", body: JSON.stringify(body) } : undefined),
      d = await r.json()
    if (!r.ok) throw Error(d.error || "Request failed")
    return d
  }
  async function load(before?: string) {
    try {
      const d = await api(
        `/api/admin/marketplace/orders?queue=${queue}${mode ? `&mode=${mode}` : ""}${slotDay ? `&slot_day=${slotDay}` : ""}${before ? `&before=${encodeURIComponent(before)}` : ""}`,
      )
      setData((old: any) => (before ? { ...d, orders: [...old.orders, ...d.orders] } : d))
    } catch (e) {
      setError((e as Error).message)
    }
  }
  async function select(id: string) {
    try {
      setSelected(await api(`/api/admin/marketplace/orders/${id}`))
      setTab("orders")
      setNote("")
      setDigital("")
      setReference("")
      // on a narrow screen the detail sits below the list: bring it into view
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        requestAnimationFrame(() => detailRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" }))
      }
    } catch (e) {
      setError((e as Error).message)
    }
  }
  useEffect(() => {
    void load()
  }, [queue, mode, slotDay])
  // deep link from search: /marketplace?order=<order id> opens that order
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("order")
    if (id) void select(id)
  }, [])
  async function action(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true)
    setError("")
    try {
      await api(`/api/admin/marketplace/orders/${selected.order.id}/actions`, {
        action,
        note,
        digitalContent: digital,
        reference,
        ...extra,
      })
      await select(selected.order.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const o = selected?.order
  const filtered = data.orders
  const filtersActive = queue !== "all" || !!mode || !!slotDay
  const clearFilters = () => { setQueue("all"); setMode(""); setSlotDay("") }
  const stale = !data.health?.last_completed_at || Date.now() - Date.parse(data.health.last_completed_at) > 300000
  const manualAttempts = o ? o.attempts.filter((a: any) => a.rail === "manual" && !["succeeded", "failed"].includes(a.state)) : []

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Marketplace operations"
          description="Seller orders, delivery and pickup exceptions, and fulfilment settings for Food, Mart and Experts."
          actions={
            <Button variant="outline" onClick={() => void load()}>
              <RefreshCw className="size-4" aria-hidden />
              Refresh
            </Button>
          }
        />

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label="Marketplace view">
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="exceptions">Exceptions</TabsTrigger>
            <TabsTrigger value="catalog">Fulfilment configuration</TabsTrigger>
          </TabsList>
        </Tabs>

        {error && (
          <p role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => { setError(""); void load() }}>Retry</Button>
          </p>
        )}
        {tab === "catalog" ? (
          <MarketplaceCatalog />
        ) : tab === "exceptions" ? (
          <ExceptionsView onOpenOrder={(id) => void select(id)} />
        ) : (
          <>
            {stale ? (
              <p role="alert" className="flex items-start gap-2 rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                Worker has not completed in the last 5 minutes. Check the scheduler and API connectivity.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Worker last completed {formatDateTime(data.health.last_completed_at)}.
              </p>
            )}

            <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
              <div className="space-y-1.5">
                <label htmlFor="mp-queue" className="block text-xs text-muted-foreground">Queue</label>
                <Select value={queue} onValueChange={setQueue}>
                  <SelectTrigger id="mp-queue" className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {QUEUES.map((q) => <SelectItem key={q} value={q}>{cap(q)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="mp-mode" className="block text-xs text-muted-foreground">Fulfilment</label>
                <Select value={mode || "__all__"} onValueChange={(v) => setMode(v === "__all__" ? "" : v)}>
                  <SelectTrigger id="mp-mode" className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All</SelectItem>
                    {["pickup", "delivery_request", "delivery", "digital"].map((m) => (
                      <SelectItem key={m} value={m}>{modeLabel(m)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="mp-slot" className="block text-xs text-muted-foreground">Slot day (UTC)</label>
                <Input id="mp-slot" type="date" className="w-44" value={slotDay} onChange={(e) => setSlotDay(e.target.value)} />
              </div>
              {filtersActive ? <Button variant="ghost" onClick={clearFilters}>Clear</Button> : null}
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-2">
              <section className="space-y-3" aria-label="Orders">
                {filtered.length === 0 ? (
                  <Card className="gap-0 py-0">
                    <EmptyState
                      icon={ClipboardList}
                      title={filtersActive ? "No orders match these filters" : "No orders in this queue"}
                      hint={filtersActive ? "Try another queue or clear the filters." : "Seller orders appear here as customers pay."}
                      action={filtersActive ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : undefined}
                    />
                  </Card>
                ) : (
                  <ul className="space-y-2">
                    {filtered.map((row: any) => {
                      const sl = slotText(row.pickup_slot_start, row.pickup_slot_end, row.snapshot.pickupTimeZone)
                      const active = o?.id === row.id
                      return (
                        <li key={row.id}>
                          <button
                            type="button"
                            aria-current={active ? "true" : undefined}
                            className={cn(
                              "block w-full rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              active && "border-primary bg-primary-tint hover:bg-primary-tint",
                            )}
                            onClick={() => void select(row.id)}
                          >
                            <span className="flex items-start justify-between gap-3">
                              <span className="min-w-0 truncate font-medium" title={row.snapshot.title}>{row.snapshot.title}</span>
                              <span className="shrink-0 text-xs capitalize text-muted-foreground">{row.line}</span>
                            </span>
                            <span className="mt-0.5 block font-mono text-xs text-muted-foreground">{row.public_id}</span>
                            <span className="mt-2 flex flex-wrap items-center gap-2">
                              <span className={pill(payTone(row.payment_state))}>{words(row.payment_state)}</span>
                              <span className={pill(fulfilTone(row.fulfillment_state))}>{words(row.fulfillment_state)}</span>
                            </span>
                            <span className="mt-2 block text-sm text-muted-foreground">
                              {modeLabel(row.fulfillment_mode)}
                              {sl ? ` · ${sl.day}, ${sl.time} (${sl.zone})` : ""}
                            </span>
                            {row.exception_reason && (
                              <span className="mt-2 flex items-center gap-1.5 text-sm text-warning-text">
                                <AlertTriangle className="size-4 shrink-0" aria-hidden />
                                {row.exception_reason}
                              </span>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {data.nextCursor && <Button variant="outline" onClick={() => void load(data.nextCursor)}>Load more</Button>}
              </section>

              {o ? (
                <section ref={detailRef} aria-label={`Order ${o.public_id}`} className="scroll-mt-4 space-y-5 rounded-xl border bg-card p-5 shadow-sm lg:sticky lg:top-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <h2 className="font-mono text-lg font-semibold">{o.public_id}</h2>
                      <p className="text-sm text-muted-foreground">
                        <span className="tabular-nums font-medium text-foreground">{formatMoney(o.snapshot.totals.total, o.snapshot.totals.payCurrency)}</span> · {modeLabel(o.fulfillment_mode)}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</Button>
                  </div>

                  <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
                    <dt className="text-muted-foreground">Contact</dt>
                    <dd className="break-words">{[o.snapshot.contactName, o.snapshot.contactPhone, o.snapshot.contactEmail].filter(Boolean).join(" · ") || "-"}</dd>
                    {o.snapshot.note ? (<><dt className="text-muted-foreground">Buyer note</dt><dd className="whitespace-pre-wrap break-words">{o.snapshot.note}</dd></>) : null}
                    <dt className="text-muted-foreground">Owner</dt>
                    <dd>{o.owner_team}{o.assigned_to ? ` · ${o.assigned_to}` : ""}</dd>
                  </dl>

                  <OrderLogistics order={o} events={selected.order.events} />

                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">Items</h3>
                    <ul className="space-y-1 text-sm">
                      {o.snapshot.lines.map((l: any) => (
                        <li key={l.id}><span className="tabular-nums text-muted-foreground">{l.quantity} ×</span> {l.title}</li>
                      ))}
                    </ul>
                  </div>

                  <InternalNote orderId={o.id} onAdded={() => select(o.id)} />

                  <div className="space-y-4 border-t pt-4">
                    <h3 className="text-sm font-semibold">Actions</h3>
                    <div className="space-y-1.5">
                      <label htmlFor="mp-assign" className="block text-sm">Assign operator ID</label>
                      <div className="flex gap-2">
                        <Input id="mp-assign" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} />
                        <Button disabled={busy} variant="outline" onClick={() => void action("assign", { assignedTo })}>Assign</Button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="mp-note" className="block text-sm">Action note</label>
                      <Input id="mp-note" value={note} onChange={(e) => setNote(e.target.value)} />
                      <p className="text-xs text-muted-foreground">Needed to mark fulfilled; used as the reason when cancelling.</p>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="mp-ref" className="block text-sm">Payment or refund reference</label>
                      <Input id="mp-ref" value={reference} onChange={(e) => setReference(e.target.value)} />
                      <p className="text-xs text-muted-foreground">Needed to confirm a payment or record a refund.</p>
                    </div>

                    {manualAttempts.map((a: any) => {
                      const proof = selected.proofs.find((p: any) => p.attemptId === a.id)
                      return (
                        <div key={a.id} className="space-y-3 rounded-lg border p-3">
                          <p className="flex flex-wrap items-center gap-2 text-sm">
                            Manual payment <span className={pill("warning")}>{words(a.state)}</span>
                          </p>
                          {proof && (
                            <a target="_blank" rel="noreferrer" className="text-sm text-primary-text underline" href={proof.url}>View proof</a>
                          )}
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button variant="outline" disabled={busy} onClick={() => void action("failed", { attemptId: a.id })}>Reject payment proof</Button>
                            <Button
                              disabled={busy || !reference.trim()}
                              onClick={() => void action("paid", { attemptId: a.id, amount: o.snapshot.totals.total, currency: o.snapshot.totals.payCurrency })}
                            >
                              Confirm exact payment received
                            </Button>
                          </div>
                        </div>
                      )
                    })}

                    {["accepted", "in_progress"].includes(o.fulfillment_state) && o.fulfillment_mode === "digital" && (
                      <div className="space-y-1.5">
                        <label htmlFor="mp-digital" className="block text-sm">Private delivery content</label>
                        <Textarea id="mp-digital" rows={4} value={digital} onChange={(e) => setDigital(e.target.value)} />
                        <p className="text-xs text-muted-foreground">Only the buyer sees this after you mark the order fulfilled.</p>
                      </div>
                    )}

                    {selected.refunds.map((r: any) => (
                      <div key={r.id} className="space-y-2 rounded-lg border p-3 text-sm">
                        <p className="flex flex-wrap items-center gap-2">
                          Refund <span className="tabular-nums font-medium">{formatMoney(r.amount, r.currency)}</span>
                          <span className={pill(r.state === "pending" ? "warning" : "neutral")}>{words(r.state)}</span>
                        </p>
                        {r.state === "pending" && (
                          <Button
                            disabled={busy || !reference.trim()}
                            onClick={() => void action("refund", { refundId: r.id, amount: Number(r.amount), currency: r.currency })}
                          >
                            Record external refund completed
                          </Button>
                        )}
                      </div>
                    ))}

                    <div className="flex flex-wrap justify-end gap-2">
                      {o.canCancel && (
                        <Button variant="outline" className="border-destructive-text/40 text-destructive-text hover:bg-destructive-surface hover:text-destructive-text" disabled={busy} onClick={() => void action("cancel", { reason: note })}>
                          Cancel / reject order
                        </Button>
                      )}
                      {o.fulfillment_state === "cancelled" && (
                        <Button disabled={busy} variant="outline" onClick={() => void action("restock")}>Restore returned stock</Button>
                      )}
                      {o.exception_reason === "LATE_PAYMENT" && (
                        <Button disabled={busy} onClick={() => void action("reacquire")}>Reacquire availability</Button>
                      )}
                      {o.payment_state === "paid" && o.fulfillment_state === "awaiting_acceptance" && (
                        <Button disabled={busy || !!o.exception_reason} onClick={() => void action("accept")}>Accept order</Button>
                      )}
                      {o.fulfillment_state === "accepted" && (
                        <Button disabled={busy} onClick={() => void action("start")}>Start fulfilment</Button>
                      )}
                      {["accepted", "in_progress"].includes(o.fulfillment_state) && (
                        <Button disabled={busy || !note || (o.fulfillment_mode === "digital" && !digital)} onClick={() => void action("fulfill")}>Mark fulfilled</Button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 border-t pt-4">
                    <h3 className="text-sm font-semibold">Timeline</h3>
                    {o.events.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No events yet.</p>
                    ) : (
                      <ol className="space-y-2 text-sm">
                        {o.events.map((e: any) => (
                          <li key={e.id} className="break-words">
                            {EVENT_LABEL[e.kind] && <span className="mr-1.5 rounded-full bg-neutral-surface px-2 py-0.5 text-xs font-medium text-neutral-text">{EVENT_LABEL[e.kind]}</span>}
                            {e.message}{" "}
                            <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(e.created_at)}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </section>
              ) : null}
            </div>

            <Card className="gap-0 overflow-hidden py-0">
              <div className="border-b px-4 py-3">
                <h2 className="text-base font-semibold">Background job exceptions</h2>
                <p className="text-sm text-muted-foreground">Jobs that failed or are retrying. Retry a failed job once the cause is fixed.</p>
              </div>
              {data.jobs.length === 0 ? (
                <EmptyState icon={ClipboardList} title="No job exceptions" hint="Failed background jobs appear here." className="py-8" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Job</TableHead>
                      <TableHead>State</TableHead>
                      <TableHead className="text-right">Attempts</TableHead>
                      <TableHead>Last error</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.jobs.map((j: any) => (
                      <TableRow key={j.id}>
                        <TableCell className="font-medium">{j.kind}</TableCell>
                        <TableCell><span className={pill(j.state === "failed" ? "destructive" : "warning")}>{words(j.state)}</span></TableCell>
                        <TableCell className="text-right tabular-nums">{j.attempts}</TableCell>
                        <TableCell className="max-w-xs truncate text-muted-foreground" title={j.last_error}>{j.last_error || "-"}</TableCell>
                        <TableCell className="text-right">
                          {j.state === "failed" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                void api(`/api/admin/marketplace/jobs/${j.id}/retry`, {})
                                  .then(() => load())
                                  .catch((e) => setError(e.message))
                              }
                            >
                              Retry job
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
