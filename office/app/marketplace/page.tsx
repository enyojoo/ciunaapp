"use client"
import { t } from "@/lib/i18n"
import { useEffect, useState } from "react"
import { ClipboardList, AlertTriangle, RefreshCw } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { officeFetch } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { PageHeader } from "@/components/office/page-header"
import { OrderAreas } from "@/components/office/order-areas"
import { EmptyState } from "@/components/office/empty-state"
import { formatDateTime } from "@/components/merchants/merchant-lib"
import { formatMoney } from "@/components/finance/finance-lib"
import { cn } from "@/lib/utils"
import { MarketplaceCatalog } from "@/components/hub/marketplace-catalog"
import { ExceptionsView } from "@/components/logistics/exceptions-view"
import { OrderLogistics } from "@/components/logistics/order-logistics"
import { InternalNote } from "@/components/logistics/internal-note"
import { modeLabel, slotText } from "@/components/logistics/logistics-lib"
import { BookingSection, ChatSection, RefundSection } from "@/components/marketplace/order-office-actions"
import { DisputesView } from "@/components/marketplace/disputes-view"
import { errorText, ERROR_TEXT } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { OrderStatus, OrderTimeline, fulfilTone, payTone, pill, words } from "@/components/marketplace/order-summary"
import { BLOCK, DANGER_QUIET, Fact, Group, TitleWithStatus } from "@/components/merchants/record-ui"
const QUEUES = ["all", "review", "acceptance", "fulfillment", "exceptions", "refunds", "overdue"]
const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)
/** How the order was paid, from its successful attempt, or the latest one. */
function paidWith(order: any): string {
  const list: any[] = order.attempts || []
  const attempt = list.find((a) => a.state === "succeeded") ?? list[list.length - 1]
  if (!attempt?.rail) return "-"
  return attempt.rail === "yookassa" ? "YooKassa" : words(attempt.rail)
}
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
    [slotDay, setSlotDay] = useState(""),
    [line, setLine] = useState(""),
    [disputeId, setDisputeId] = useState<string | undefined>(undefined),
    [viaProvider, setViaProvider] = useState(false)
  const { can } = usePermissions()
  const canFinance = can("finance.manage")
  async function api(path: string, body?: unknown) {
    const r = await officeFetch(path, body ? { method: "POST", body: JSON.stringify(body) } : undefined),
      d = await r.json()
    if (!r.ok) throw Error(ERROR_TEXT[d.errorCode] ? errorText(d.errorCode) : d.error || t("Request failed"))
    return d
  }
  async function load(before?: string) {
    try {
      const d = await api(
        `/api/admin/marketplace/orders?queue=${queue}${mode ? `&mode=${mode}` : ""}${slotDay ? `&slot_day=${slotDay}` : ""}${line ? `&line=${line}` : ""}${before ? `&before=${encodeURIComponent(before)}` : ""}`,
      )
      setData((old: any) => (before ? { ...d, orders: [...old.orders, ...d.orders] } : d))
    } catch (e) {
      setError((e as Error).message)
    }
  }
  async function select(id: string, fromDispute?: string) {
    try {
      setDisputeId(fromDispute)
      setSelected(await api(`/api/admin/marketplace/orders/${id}`))
      setTab((t) => (t === "disputes" ? t : "orders"))
      setNote("")
      setViaProvider(false)
      setDigital("")
      setReference("")
    } catch (e) {
      setError((e as Error).message)
    }
  }
  useEffect(() => {
    void load()
  }, [queue, mode, slotDay, line])
  // deep link from search: /marketplace?order=<order id> opens that order
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("tab") === "disputes") setTab("disputes")
    const id = params.get("order")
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
      await select(selected.order.id, disputeId)
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const refresh = async () => { await select(selected.order.id, disputeId); await load() }
  const detail = useLastValue<any>(selected)
  const o = detail?.order
  const filtered = data.orders
  const filtersActive = queue !== "all" || !!mode || !!slotDay || !!line
  const clearFilters = () => { setQueue("all"); setMode(""); setSlotDay(""); setLine("") }
  const stale = !data.health?.last_completed_at || Date.now() - Date.parse(data.health.last_completed_at) > 300000
  const manualAttempts = o ? (o.attempts || []).filter((a: any) => a.rail === "manual" && !["succeeded", "failed"].includes(a.state)) : []

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Marketplace operations")}
          actions={
            <Button variant="outline" onClick={() => void load()}>
              <RefreshCw className="size-4" aria-hidden />
              {t("Refresh")}
            </Button>
          }
        />
        <OrderAreas current="marketplace" />

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label={t("Marketplace view")}>
            <TabsTrigger value="orders">{t("Orders")}</TabsTrigger>
            <TabsTrigger value="exceptions">{t("Exceptions")}</TabsTrigger>
            <TabsTrigger value="disputes">{t("Disputes")}</TabsTrigger>
            <TabsTrigger value="catalog">{t("Fulfilment configuration")}</TabsTrigger>
          </TabsList>
        </Tabs>

        {error && (
          <p role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => { setError(""); void load() }}>{t("Retry")}</Button>
          </p>
        )}
        {tab === "catalog" ? (
          <MarketplaceCatalog />
        ) : tab === "disputes" ? (
          <DisputesView onOpenOrder={(id, dispute) => void select(id, dispute)} />
        ) : tab === "exceptions" ? (
          <ExceptionsView onOpenOrder={(id) => void select(id)} />
        ) : (
          <>
            {stale ? (
              <p role="alert" className="flex items-start gap-2 rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t("Worker has not completed in the last 5 minutes. Check the scheduler and API connectivity.")}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("Worker last completed {date}.", { date: formatDateTime(data.health.last_completed_at) })}
              </p>
            )}

            <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
              <div className="space-y-1.5">
                <label htmlFor="mp-queue" className="block text-xs text-muted-foreground">{t("Queue")}</label>
                <Select value={queue} onValueChange={setQueue}>
                  <SelectTrigger id="mp-queue" className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {QUEUES.map((q) => <SelectItem key={q} value={q}>{t(`${cap(q)}##queue`)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="mp-line" className="block text-xs text-muted-foreground">{t("Service line")}</label>
                <Select value={line || "__all__"} onValueChange={(v) => setLine(v === "__all__" ? "" : v)}>
                  <SelectTrigger id="mp-line" className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">{t("All")}</SelectItem>
                    {["food", "mart", "experts"].map((l) => <SelectItem key={l} value={l}>{t(`${l}##hub`)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="mp-mode" className="block text-xs text-muted-foreground">{t("Fulfilment")}</label>
                <Select value={mode || "__all__"} onValueChange={(v) => setMode(v === "__all__" ? "" : v)}>
                  <SelectTrigger id="mp-mode" className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">{t("All")}</SelectItem>
                    {["pickup", "delivery_request", "delivery", "digital"].map((m) => (
                      <SelectItem key={m} value={m}>{modeLabel(m)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="mp-slot" className="block text-xs text-muted-foreground">{t("Slot day (UTC)")}</label>
                <Input id="mp-slot" type="date" className="w-44" value={slotDay} onChange={(e) => setSlotDay(e.target.value)} />
              </div>
              {filtersActive ? <Button variant="ghost" onClick={clearFilters}>{t("Clear")}</Button> : null}
            </div>

            <section className="space-y-3" aria-label={t("Orders")}>
              <Card className="gap-0 overflow-hidden py-0">
                {filtered.length === 0 ? (
                  <EmptyState
                    icon={ClipboardList}
                    title={filtersActive ? t("No orders match these filters") : t("No orders in this queue")}
                    hint={filtersActive ? t("Try another queue or clear the filters.") : t("Seller orders appear here as customers pay.")}
                    action={filtersActive ? <Button variant="outline" onClick={clearFilters}>{t("Clear filters")}</Button> : undefined}
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("Order")}</TableHead>
                        <TableHead className="min-w-52">{t("Store or item")}</TableHead>
                        <TableHead className="min-w-36">{t("Merchant")}</TableHead>
                        <TableHead>{t("Customer")}</TableHead>
                        <TableHead className="text-right">{t("Total")}</TableHead>
                        <TableHead>{t("Status")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((row: any) => {
                        const sl = slotText(row.pickup_slot_start, row.pickup_slot_end, row.snapshot.pickupTimeZone)
                        return (
                          <RecordRow key={row.id} data-state={selected?.order?.id === row.id ? "selected" : undefined} onOpen={() => void select(row.id)}>
                            <TableCell className="whitespace-nowrap font-mono text-xs">{row.public_id}</TableCell>
                            <TableCell className="max-w-[20rem]">
                              <div className="min-w-0 break-words font-medium" title={row.snapshot.title}>{row.snapshot.title}</div>
                              <div className="text-xs text-muted-foreground">
                                <span className="capitalize">{t(`${row.line}##hub`)}</span> · {modeLabel(row.fulfillment_mode)}
                                {sl ? ` · ${sl.day}, ${sl.time} (${sl.zone})` : ""}
                              </div>
                            </TableCell>
                            <TableCell className="min-w-0 break-words">{row.seller_name || <span className="text-muted-foreground">-</span>}</TableCell>
                            <TableCell>{row.snapshot.contactName || <span className="text-muted-foreground">-</span>}</TableCell>
                            <TableCell className="whitespace-nowrap text-right tabular-nums">{formatMoney(row.snapshot.totals?.total, row.snapshot.totals?.payCurrency)}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                <span className={pill(payTone(row.payment_state))}><span className="sr-only">{t("Payment:")} </span>{words(row.payment_state)}</span>
                                <span className={pill(fulfilTone(row.fulfillment_state))}><span className="sr-only">{t("Fulfilment:")} </span>{words(row.fulfillment_state)}</span>
                                {row.overdue_at && !["fulfilled", "cancelled"].includes(row.fulfillment_state) ? <span className={pill("destructive")}>{t("Overdue##order")}</span> : null}
                              </div>
                              {row.exception_reason ? (
                                <span className="mt-1 flex items-center gap-1.5 text-xs text-warning-text"><AlertTriangle className="size-3.5 shrink-0" aria-hidden />{row.exception_reason}</span>
                              ) : null}
                            </TableCell>
                          </RecordRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                )}
              </Card>
              {data.nextCursor && <Button variant="outline" onClick={() => void load(data.nextCursor)}>{t("Load more")}</Button>}
            </section>

            <Card className="gap-0 overflow-hidden py-0">
              <div className="border-b px-4 py-3">
                <h2 className="text-base font-semibold">{t("Background job exceptions")}</h2>
                <p className="text-sm text-muted-foreground">{t("Jobs that failed or are retrying. Retry a failed job once the cause is fixed.")}</p>
              </div>
              {data.jobs.length === 0 ? (
                <EmptyState icon={ClipboardList} title={t("No job exceptions")} hint={t("Failed background jobs appear here.")} className="py-8" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Job")}</TableHead>
                      <TableHead>{t("State##job")}</TableHead>
                      <TableHead className="text-right">{t("Attempts")}</TableHead>
                      <TableHead>{t("Last error")}</TableHead>
                      <TableHead className="text-right">{t("Action")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.jobs.map((j: any) => (
                      <TableRow key={j.id}>
                        <TableCell className="font-medium">{j.kind}</TableCell>
                        <TableCell><span className={pill(j.state === "failed" ? "destructive" : "warning")}>{words(j.state)}</span></TableCell>
                        <TableCell className="text-right tabular-nums">{j.attempts}</TableCell>
                        <TableCell className="max-w-xs min-w-0 break-words text-muted-foreground" title={j.last_error}>{j.last_error || "-"}</TableCell>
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
                              {t("Retry job")}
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
      <Sheet
        open={!!selected?.order}
        onOpenChange={(v) => { if (!v) setSelected(null) }}
        size="md"
        title={o ? <TitleWithStatus title={<span className="font-mono">{o.public_id}</span>} status={<OrderStatus order={o} />} /> : t("Order")}
        description={o ? <>{o.snapshot.title} · {modeLabel(o.fulfillment_mode)}</> : undefined}
        bodyClassName="space-y-5"
        footer={o ? (
          <>
                      {o.canCancel && (
                        <Button variant="ghost" className={cn(BLOCK, DANGER_QUIET)} disabled={busy} onClick={() => void action("cancel", { reason: note })}>
                          {t("Cancel / reject order")}
                        </Button>
                      )}
                      {o.fulfillment_state === "cancelled" && (
                        <Button className={BLOCK} disabled={busy} variant="outline" onClick={() => void action("restock")}>{t("Restore returned stock")}</Button>
                      )}
                      {o.exception_reason === "LATE_PAYMENT" && (
                        <Button className={BLOCK} disabled={busy} onClick={() => void action("reacquire")}>{t("Reacquire availability")}</Button>
                      )}
                      {o.payment_state === "paid" && o.fulfillment_state === "awaiting_acceptance" && (
                        <Button className={BLOCK} disabled={busy || !!o.exception_reason} onClick={() => void action("accept")}>{t("Accept order")}</Button>
                      )}
                      {o.fulfillment_state === "accepted" && o.line !== "experts" && (
                        <Button className={BLOCK} disabled={busy} onClick={() => void action("start")}>{t("Start fulfilment")}</Button>
                      )}
                      {["accepted", "in_progress"].includes(o.fulfillment_state) && o.line !== "experts" && (
                        <Button className={BLOCK} disabled={busy || !note || (o.fulfillment_mode === "digital" && !digital)} onClick={() => void action("fulfill")}>{t("Mark fulfilled")}</Button>
                      )}
          </>
        ) : null}
      >
        {o && (
          <>
            {error && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{error}</p>}
            <OrderTimeline order={o} />
            <Group>
              <Fact label={t("Paid with")}>{paidWith(o)}</Fact>
              <Fact label={t("Total")}>{formatMoney(o.snapshot.totals.total, o.snapshot.totals.payCurrency)}</Fact>
              <Fact label={t("Contact")}>{[o.snapshot.contactName, o.snapshot.contactPhone, o.snapshot.contactEmail].filter(Boolean).join(" · ")}</Fact>
              {o.snapshot.note ? <Fact label={t("Buyer note")}><span className="whitespace-pre-wrap">{o.snapshot.note}</span></Fact> : null}
              <Fact label={t("Owner")}>{o.owner_team}{o.assigned_to ? ` · ${o.assigned_to}` : ""}</Fact>
            </Group>

                  <OrderLogistics order={o} events={detail.order.events} />

                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">{t("Items")}</h3>
                    <ul className="space-y-1 text-sm">
                      {o.snapshot.lines.map((l: any) => (
                        <li key={l.id}><span className="tabular-nums text-muted-foreground">{l.quantity} ×</span> {l.title}</li>
                      ))}
                    </ul>
                  </div>

                  <InternalNote orderId={o.id} onAdded={() => select(o.id, disputeId)} />

                  <div className="space-y-4 border-t pt-4">
                    <h3 className="text-sm font-semibold">{t("Actions")}</h3>
                    <div className="space-y-1.5">
                      <label htmlFor="mp-assign" className="block text-sm">{t("Assign operator ID")}</label>
                      <div className="flex gap-2">
                        <Input id="mp-assign" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} />
                        <Button disabled={busy} variant="outline" onClick={() => void action("assign", { assignedTo })}>{t("Assign")}</Button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="mp-note" className="block text-sm">{t("Action note")}</label>
                      <Input id="mp-note" value={note} onChange={(e) => setNote(e.target.value)} />
                      <p className="text-xs text-muted-foreground">{t("Needed to mark fulfilled; used as the reason when cancelling.")}</p>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="mp-ref" className="block text-sm">{t("Payment or refund reference")}</label>
                      <Input id="mp-ref" value={reference} onChange={(e) => setReference(e.target.value)} />
                      <p className="text-xs text-muted-foreground">{t("Needed to confirm a payment or record a refund.")}</p>
                    </div>

                    {manualAttempts.map((a: any) => {
                      const proof = detail.proofs.find((p: any) => p.attemptId === a.id)
                      return (
                        <div key={a.id} className="space-y-3 rounded-lg border p-3">
                          <p className="flex flex-wrap items-center gap-2 text-sm">
                            {t("Manual payment")} <span className={pill("warning")}>{words(a.state)}</span>
                          </p>
                          {proof && (
                            <a target="_blank" rel="noreferrer" className="text-sm text-primary-text underline" href={proof.url}>{t("View proof")}</a>
                          )}
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button variant="outline" disabled={busy} onClick={() => void action("failed", { attemptId: a.id })}>{t("Reject payment proof")}</Button>
                            <Button
                              disabled={busy || !reference.trim()}
                              onClick={() => void action("paid", { attemptId: a.id, amount: o.snapshot.totals.total, currency: o.snapshot.totals.payCurrency })}
                            >
                              {t("Confirm exact payment received")}
                            </Button>
                          </div>
                        </div>
                      )
                    })}

                    {["accepted", "in_progress"].includes(o.fulfillment_state) && o.fulfillment_mode === "digital" && (
                      <div className="space-y-1.5">
                        <label htmlFor="mp-digital" className="block text-sm">{t("Private delivery content")}</label>
                        <Textarea id="mp-digital" rows={4} value={digital} onChange={(e) => setDigital(e.target.value)} />
                        <p className="text-xs text-muted-foreground">{t("Only the buyer sees this after you mark the order fulfilled.")}</p>
                      </div>
                    )}

                    {detail.refunds.map((r: any) => (
                      <div key={r.id} className="space-y-2 rounded-lg border p-3 text-sm">
                        <p className="flex flex-wrap items-center gap-2">
                          {t("Refund##noun")} <span className="tabular-nums font-medium">{formatMoney(r.amount, r.currency)}</span>
                          <span className={pill(r.state === "pending" ? "warning" : "neutral")}>{words(r.state)}</span>
                        </p>
                        {r.state === "pending" && canFinance && (
                          <div className="space-y-2">
                            <Button
                              disabled={busy || (!viaProvider && !reference.trim())}
                              onClick={() => void action("refund", { refundId: r.id, amount: Number(r.amount), currency: r.currency, ...(viaProvider ? { viaProvider: true } : {}) })}
                            >
                              {viaProvider ? t("Send refund through YooKassa") : t("Record external refund completed")}
                            </Button>
                            {(o.attempts || []).some((a: any) => a.rail === "yookassa" && a.state === "succeeded") && (
                              <label className="flex items-center gap-2">
                                <Checkbox checked={viaProvider} onCheckedChange={(c) => setViaProvider(c === true)} />
                                {t("Send the money through YooKassa")}
                              </label>
                            )}
                          </div>
                        )}
                      </div>
                    ))}

                  </div>

                  <BookingSection key={`booking-${o.id}`} order={o} onChanged={refresh} />
                  <RefundSection key={`refund-${o.id}-${disputeId ?? ""}`} order={o} refunds={detail.refunds || []} disputeId={disputeId} onChanged={refresh} />
                  <ChatSection key={`chat-${o.id}`} orderId={o.id} />

                  <div className="space-y-2 border-t pt-4">
                    <h3 className="text-sm font-semibold">{t("Timeline")}</h3>
                    {o.events.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t("No events yet.")}</p>
                    ) : (
                      <ol className="space-y-2 text-sm">
                        {o.events.map((e: any) => (
                          <li key={e.id} className="break-words">
                            {EVENT_LABEL[e.kind] && <span className="mr-1.5 rounded-full bg-neutral-surface px-2 py-0.5 text-xs font-medium text-neutral-text">{t(EVENT_LABEL[e.kind])}</span>}
                            {e.message}{" "}
                            <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(e.created_at)}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
          </>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
