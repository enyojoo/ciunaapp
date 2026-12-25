"use client"

import { useOnReturn, usePageShownRef } from "@/components/office/page-shown"
import { useCallback, useEffect, useRef, useState } from "react"
import { Search, Inbox, MessageSquare, X } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api, formatDateTime, jsonBody } from "@/components/merchants/merchant-lib"
import { SlaChip, type Sla } from "@/components/office/sla-chip"
import { CustomerContextPanel, type CustomerContext } from "@/components/support/customer-context"
import { usePermissions } from "@/lib/permissions"
import { t, tn } from "@/lib/i18n"

type Status = "open" | "awaiting_customer" | "resolved"
interface Row {
  id: string
  public_id: string
  topic: string
  subject: string
  status: Status
  assigned_to: string | null
  agent_unread: number
  last_message_at: string
  last_message_preview: string | null
  sla?: Sla | null
  customer: { name: string | null; email: string | null }
}
interface Message { id: number; sender_kind: "customer" | "agent" | "system"; body: string; created_at: string; attachments?: { id: string; url: string }[] }
interface Thread { request: Row & { order_id?: string | null; transaction_ref?: string | null; created_at: string; resolved_at: string | null }; messages: Message[]; context?: CustomerContext }

const TABS = [
  { value: "open", label: "Needs reply" },
  { value: "awaiting_customer", label: "Waiting for customer" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
]
const STATUS_LABEL: Record<Status, string> = { open: "Needs reply", awaiting_customer: "Waiting for customer", resolved: "Resolved" }
const STATUS_TONE: Record<Status, string> = {
  open: "bg-warning-surface text-warning-text",
  awaiting_customer: "bg-neutral-surface text-neutral-text",
  resolved: "bg-success-surface text-success-text",
}
const MAX = 4000
const ASSIGNED = [
  { value: "me", label: "Mine" },
  { value: "none", label: "Unassigned" },
  { value: "all", label: "All" },
]
const initials = (name: string) => name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("")
const age = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 60) return t("{n} min", { n: m })
  return m < 2880 ? t("{n} h", { n: Math.floor(m / 60) }) : t("{n} d", { n: Math.floor(m / 1440) })
}

export default function SupportPage() {
  const { can } = usePermissions()
  const canManage = can("support.manage")
  const [tab, setTab] = useState("open")
  const [assigned, setAssigned] = useState("all")
  const [search, setSearch] = useState("")
  const [q, setQ] = useState("")
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const onScreen = usePageShownRef()
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [thread, setThread] = useState<Thread | null>(null)
  const [threadError, setThreadError] = useState<string | null>(null)
  const [reply, setReply] = useState("")
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  const loadList = useCallback(async () => {
    const p = new URLSearchParams({ limit: "50" })
    if (tab !== "all") p.set("status", tab)
    if (assigned !== "all") p.set("assigned", assigned)
    if (q) p.set("q", q)
    const res = await api<{ requests: Row[]; total: number }>(`/api/admin/support?${p}`)
    if (res.ok) { setRows(res.data.requests); setTotal(res.data.total); setError(null) } else setError(res.error)
    setLoading(false)
  }, [tab, assigned, q])

  const loadThread = useCallback(async (id: string) => {
    const res = await api<Thread>(`/api/admin/support/${id}`)
    if (res.ok) { setThread(res.data); setThreadError(null) } else setThreadError(res.error)
  }, [])

  useOnReturn(loadList)
  useEffect(() => { setLoading(true); void loadList() }, [loadList])
  useEffect(() => {
    const timer = setInterval(() => { if (!onScreen.current) return; void loadList(); if (selected) void loadThread(selected) }, 20000)
    return () => clearInterval(timer)
  }, [loadList, loadThread, selected])
  useEffect(() => { if (selected) { setThread(null); void loadThread(selected) } }, [selected, loadThread])
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }) }, [thread?.messages.length])

  async function send() {
    if (!selected || !reply.trim() || busy) return
    setBusy(true)
    setThreadError(null)
    const res = await api(`/api/admin/support/${selected}/messages`, jsonBody("POST", { body: reply.trim() }))
    setBusy(false)
    if (!res.ok) { setThreadError(res.error); return }
    setReply("")
    await Promise.all([loadThread(selected), loadList()])
  }

  async function patch(body: Record<string, unknown>) {
    if (!selected) return
    setBusy(true)
    setThreadError(null)
    const res = await api(`/api/admin/support/${selected}`, jsonBody("PATCH", body))
    setBusy(false)
    if (!res.ok) { setThreadError(res.error); return }
    await Promise.all([loadThread(selected), loadList()])
  }

  const r = thread?.request
  const over = [...reply].length > MAX

  return (
    <>
      <div className="space-y-6">
        <PageHeader title={t("Support requests")} />

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label={t("Assigned")} className="flex flex-wrap gap-2">
            {ASSIGNED.map((a) => (
              <button key={a.value} type="button" aria-pressed={assigned === a.value} onClick={() => setAssigned(a.value)} className={`inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${assigned === a.value ? "border-ink bg-ink text-white" : "border-border bg-card text-foreground hover:bg-muted"}`}>{t(a.label)}</button>
            ))}
          </div>
          <Select value={tab} onValueChange={setTab}>
            <SelectTrigger className="h-10 w-52 sm:ml-auto" aria-label={t("Status")}><SelectValue /></SelectTrigger>
            <SelectContent>{TABS.map((s) => <SelectItem key={s.value} value={s.value}>{s.value === "all" ? t("Any status") : t(s.label)}</SelectItem>)}</SelectContent>
          </Select>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input className="h-10 pl-9" placeholder={t("Subject or reference")} aria-label={t("Search")} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {(assigned !== "all" || search) && (
            <Button variant="ghost" className="h-10" onClick={() => { setAssigned("all"); setSearch("") }}><X aria-hidden />{t("Clear")}</Button>
          )}
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => { setLoading(true); void loadList() }}>{t("Retry")}</Button>
          </div>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_280px]">
          <Card className="gap-0 overflow-hidden py-0">
            <div className="max-h-[calc(100vh-17rem)] min-h-40 divide-y overflow-auto">
              {loading && rows.length === 0 && (
                <div className="space-y-3 p-4" aria-busy="true" aria-label={t("Loading requests")}>
                  {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              )}
              {!loading && rows.length === 0 && !error && <EmptyState icon={Inbox} title={t("No requests match")} hint={t("Try another tab or clear the filters.")} />}
              {rows.map((row) => {
                const name = row.customer.name || row.customer.email || t("Customer")
                return (
                  <button key={row.id} type="button" aria-current={selected === row.id ? "true" : undefined} onClick={() => setSelected(row.id)} className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 ${selected === row.id ? "bg-muted" : ""}`}>
                    <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-tint text-sm font-bold text-primary-text">{initials(name)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 break-words text-sm font-semibold" title={row.subject}>{row.subject}</span>
                        {row.agent_unread > 0 && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" role="img" aria-label={t("New message")} />}
                      </span>
                      <span className="block min-w-0 break-words text-xs text-muted-foreground" title={formatDateTime(row.last_message_at)}>{name} · {age(row.last_message_at)}</span>
                      {row.last_message_preview && <span className="block min-w-0 break-words text-xs text-muted-foreground">{row.last_message_preview}</span>}
                      {row.sla && <span className="mt-1 block"><SlaChip sla={row.sla} /></span>}
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[row.status]}`}>{row.status === "awaiting_customer" ? t("Waiting") : t(STATUS_LABEL[row.status])}</span>
                  </button>
                )
              })}
            </div>
            <div className="border-t px-4 py-2.5 text-xs text-muted-foreground">{rows.length < total ? t("Showing {shown} of {total} requests", { shown: rows.length, total }) : tn(total, "{n} request", "{n} requests", { n: total })}</div>
          </Card>

          <Card className="flex min-h-[32rem] min-w-0 flex-col gap-0 py-0 lg:h-[calc(100vh-14rem)]">
            {!selected ? (
              <EmptyState className="m-auto" icon={MessageSquare} title={t("Pick a request")} hint={t("Choose one from the list to read the conversation and reply.")} />
            ) : !r ? (
              threadError ? (
              <div className="m-auto flex flex-col items-center gap-3 p-6 text-center" role="alert">
                <p className="text-sm text-destructive-text">{threadError}</p>
                <Button size="sm" variant="outline" onClick={() => selected && void loadThread(selected)}>{t("Retry")}</Button>
              </div>
            ) : (
              <div className="space-y-3 p-4" aria-busy="true" aria-label={t("Loading conversation")}><Skeleton className="h-8 w-2/3" /><Skeleton className="h-16 w-full" /><Skeleton className="ml-auto h-12 w-3/4" /></div>
            )
            ) : (
              <>
                <div className="flex flex-wrap items-start gap-3 p-4 pb-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="break-words text-base font-semibold">{r.subject}</h2>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_TONE[r.status]}`}>{t(STATUS_LABEL[r.status])}</span>
                    </div>
                    <p className="break-words text-xs text-muted-foreground">{r.customer.name || t("Customer")} {r.customer.email ? `· ${r.customer.email}` : ""} · {r.public_id} · {t(`${r.topic}##topic`)}</p>
                  </div>
                  {canManage && (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" disabled={busy} onClick={() => patch({ assignTo: r.assigned_to ? null : "me" })}>{r.assigned_to ? t("Unassign") : t("Assign to me")}</Button>
                      {r.status !== "resolved" && <Button disabled={busy} onClick={() => patch({ status: "resolved" })}>{t("Resolve")}</Button>}
                    </div>
                  )}
                </div>
                <div className="min-h-48 flex-1 space-y-3 overflow-auto p-4">
                  {thread!.messages.map((m) => m.sender_kind === "system" ? (
                    <p key={m.id} className="text-center text-xs font-medium text-muted-foreground">{m.body === "resolved" ? t("Marked as resolved") : m.body} · {formatDateTime(m.created_at)}</p>
                  ) : (
                    <div key={m.id} className={`flex flex-col ${m.sender_kind === "agent" ? "items-end" : "items-start"}`}>
                      <div className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${m.sender_kind === "agent" ? "bg-ink text-white" : "bg-muted"}`}>{m.body}</div>
                      {m.attachments?.length ? (
                        <div className="mt-1 flex flex-wrap gap-2">
                          {m.attachments.map((a) => (
                            <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={a.url} alt={t("Photo from the customer")} className="h-28 w-28 rounded-lg border object-cover" />
                            </a>
                          ))}
                        </div>
                      ) : null}
                      <span className="mt-0.5 text-xs text-muted-foreground">{m.sender_kind === "agent" ? t("Support") : t("Customer")} · {formatDateTime(m.created_at)}</span>
                    </div>
                  ))}
                  <div ref={end} />
                </div>
                {threadError && <p className="mx-4 mb-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">{threadError}</p>}
                {canManage ? (
                  <div className="space-y-1 p-4 pt-2">
                    <div className="flex items-end gap-2">
                      <Textarea rows={1} className="min-h-12 min-w-0 flex-1" value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t("Reply")} aria-label={t("Reply")} />
                      <Button size="lg" aria-label={t("Send reply")} disabled={busy || !reply.trim() || over} onClick={send}>{t("Send##reply")}</Button>
                    </div>
                    <span aria-live="polite" className={`block text-xs ${over ? "font-semibold text-destructive-text" : "text-muted-foreground"}`}>{[...reply].length} / {MAX}</span>
                  </div>
                ) : (
                  <p className="border-t p-4 text-sm text-muted-foreground">{t("Your role can read requests but not reply.")}</p>
                )}
              </>
            )}
          </Card>
          {r && thread?.context && (
            <div className="min-w-0 lg:col-start-2 xl:col-start-auto xl:max-h-[calc(100vh-14rem)] xl:overflow-auto">
              <CustomerContextPanel context={thread.context} orderId={r.order_id ?? null} transferRef={r.transaction_ref ?? null} onOpenRequest={setSelected} />
            </div>
          )}
        </div>
      </div>
    </>
  )
}
