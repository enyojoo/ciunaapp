"use client"

import { useCallback, useEffect, useState } from "react"
import { Calendar, Download, ScrollText, SlidersHorizontal, X } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, formatDateTime } from "@/components/merchants/merchant-lib"
import { EntityPicker, type Option } from "@/components/office/entity-picker"
import { SavedViews, type ViewFilters } from "@/components/office/saved-views"
import { officeFetch } from "@/lib/api-client"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { usePermissions } from "@/lib/permissions"
import { ROLE_LABELS } from "@/lib/office-nav"
import { t } from "@/lib/i18n"

const PAGE = 50

interface Entry {
  id: number
  actor_kind: string
  actor_id: string | null
  actor_role: string | null
  actor_name?: string | null
  actor_email?: string | null
  merchant_id: string | null
  merchant_name?: string | null
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown>
  created_at: string
}

const FILTERS = [
  { key: "entity_type", label: "Entity type" },
  { key: "action", label: "Action" },
  { key: "entity_id", label: "Entity ID" },
] as const

type Picked = { actor: Option | null; merchant: Option | null }

/** "transaction.status_changed" reads as "Transaction status changed"; the stored code stays in the sheet. */
const actionLabel = (a: string) => { const w = a.replace(/[._]+/g, " "); return w.charAt(0).toUpperCase() + w.slice(1) }
const reasonOf = (d: Record<string, unknown> | null | undefined) => {
  const r = d?.reason ?? d?.note
  return typeof r === "string" ? r : ""
}
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v)
const text = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v))
const who = (e: Entry) => e.actor_name || e.actor_email || (e.actor_id ? e.actor_id.slice(0, 8) : t(`${e.actor_kind}##actor name`))

/** What the entry recorded, one row per field. Old and new values ("from"/"to", "before"/"after") read as "old → new". */
function changesOf(details: Record<string, unknown> | null | undefined): Array<{ key: string; value: string }> {
  const d = details ?? {}
  const rows: Array<{ key: string; value: string }> = []
  const used = new Set<string>()
  if ("from" in d && "to" in d) {
    rows.push({ key: "status" in d ? "status" : "value", value: `${text(d.from)} → ${text(d.to)}` })
    used.add("from").add("to")
  } else if ("before" in d && "after" in d) {
    const { before, after } = d
    if (isRecord(before) && isRecord(after)) {
      for (const k of Object.keys(after)) {
        if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) rows.push({ key: k, value: `${text(before[k])} → ${text(after[k])}` })
      }
    } else {
      rows.push({ key: "value", value: `${text(before)} → ${text(after)}` })
    }
    used.add("before").add("after")
  }
  for (const [k, v] of Object.entries(d)) if (!used.has(k) && k !== "ip") rows.push({ key: k, value: text(v) })
  return rows
}

const CHIP = "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
const chip = (on: boolean) => `${CHIP} ${on ? "border-ink bg-ink text-white" : "border-border bg-card text-foreground hover:bg-muted"}`

export default function AuditPage() {
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [picked, setPicked] = useState<Picked>({ actor: null, merchant: null })
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [exporting, setExporting] = useState(false)
  const [applied, setApplied] = useState<Record<string, string>>({})
  const [offset, setOffset] = useState(0)
  const [entries, setEntries] = useState<Entry[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<Entry | null>(null)
  const shown = useLastValue(open)
  const { me } = usePermissions()
  const [showFilters, setShowFilters] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const p = new URLSearchParams({ limit: String(PAGE), offset: String(offset) })
    Object.entries(applied).forEach(([k, v]) => { if (v) p.set(k, v) })
    const res = await api<{ entries: Entry[]; total: number }>(`/api/admin/audit?${p}`)
    if (res.ok) { setEntries(res.data.entries); setTotal(res.data.total) } else setError(res.error)
    setLoading(false)
  }, [applied, offset])

  useEffect(() => { load() }, [load])

  const filtersNow = (): Record<string, string> => {
    const next: Record<string, string> = {}
    Object.entries(draft).forEach(([k, v]) => { if (v.trim()) next[k] = v.trim() })
    if (applied.group) next.group = applied.group
    if (picked.actor) next.actor_id = picked.actor.id
    if (picked.merchant) next.merchant_id = picked.merchant.id
    if (from) next.from = from
    if (to) next.to = to
    return next
  }
  const apply = () => { setOffset(0); setApplied(filtersNow()) }
  const clear = () => { setDraft({}); setPicked({ actor: null, merchant: null }); setFrom(""); setTo(""); setApplied({}); setOffset(0) }

  // saved views keep ids with their names so the pickers show names again
  const current = (): ViewFilters => ({ ...filtersNow(), actor_name: picked.actor?.label ?? "", merchant_name: picked.merchant?.label ?? "" })
  const applyView = (f: ViewFilters) => {
    const str = (k: string) => (typeof f[k] === "string" ? (f[k] as string) : "")
    const next: Record<string, string> = {}
    for (const k of ["group", "entity_type", "action", "entity_id", "actor_id", "merchant_id", "from", "to"]) if (str(k)) next[k] = str(k)
    setDraft(Object.fromEntries(FILTERS.filter((x) => next[x.key]).map((x) => [x.key, next[x.key]])))
    setPicked({
      actor: next.actor_id ? { id: next.actor_id, label: str("actor_name") || next.actor_id.slice(0, 8) } : null,
      merchant: next.merchant_id ? { id: next.merchant_id, label: str("merchant_name") || next.merchant_id.slice(0, 8) } : null,
    })
    setFrom(next.from || ""); setTo(next.to || "")
    setOffset(0); setApplied(next)
  }

  const searchActors = async (q: string): Promise<Option[]> => {
    const r = await api<{ actors: Array<{ id: string; name: string | null; email: string; role: string }> }>(`/api/admin/audit/actors?q=${encodeURIComponent(q)}`)
    return r.ok ? r.data.actors.map((a) => ({ id: a.id, label: a.name || a.email, sub: a.name ? `${a.email} · ${t(ROLE_LABELS[a.role] ?? a.role)}` : t(ROLE_LABELS[a.role] ?? a.role) })) : []
  }
  const searchMerchants = async (q: string): Promise<Option[]> => {
    const r = await api<{ merchants: Array<{ id: string; name: string; type: string }> }>(`/api/admin/audit/actors?q=${encodeURIComponent(q)}`)
    return r.ok ? r.data.merchants.map((m) => ({ id: m.id, label: m.name, sub: m.type })) : []
  }

  const exportCsv = async () => {
    setExporting(true); setError(null)
    try {
      const p = new URLSearchParams()
      Object.entries(applied).forEach(([k, v]) => { if (v) p.set(k, v) })
      const res = await officeFetch(`/api/admin/audit/export?${p}`)
      if (!res.ok) { setError(res.status === 403 ? t("Your role can't export the audit log.") : t("Export failed. Try again.")); return }
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement("a")
      a.href = url; a.download = `audit-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
    } catch { setError(t("Export failed. Try again.")) } finally { setExporting(false) }
  }

  // the chips are ready-made filter sets on the same query the form uses
  const today = new Date().toISOString().slice(0, 10)
  const keys = Object.keys(applied)
  const only = (want: Record<string, string>) => keys.length === Object.keys(want).length && Object.entries(want).every(([k, v]) => applied[k] === v)
  const presets: Array<{ label: string; on: boolean; filters: ViewFilters }> = [
    ...(me ? [{ label: "Mine", on: only({ actor_id: me.id }), filters: { actor_id: me.id, actor_name: me.name || me.email } }] : []),
    { label: "Refunds", on: only({ group: "refunds" }), filters: { group: "refunds" } },
    { label: "Rates", on: only({ entity_type: "exchange_rates" }), filters: { entity_type: "exchange_rates" } },
    { label: "Today", on: only({ from: today, to: today }), filters: { from: today, to: today } },
  ]
  const dirty = keys.length > 0 || Object.values(draft).some(Boolean) || Boolean(picked.actor || picked.merchant || from || to)
  const changes = changesOf(shown?.details)

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Audit log")}
          actions={<Button type="button" variant="outline" disabled={exporting} onClick={exportCsv}><Download aria-hidden />{exporting ? t("Exporting…") : t("Export CSV")}</Button>}
        />

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Quick filters")}>
          <button type="button" aria-pressed={keys.length === 0} className={chip(keys.length === 0)} onClick={clear}>{t("All actions")}</button>
          {presets.map((p) => (
            <button key={p.label} type="button" aria-pressed={p.on} className={chip(p.on)} onClick={() => applyView(p.filters)}>
              {p.label === "Today" ? <Calendar className="size-4" aria-hidden /> : null}{t(p.label)}
            </button>
          ))}
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <Button type="button" variant="outline" aria-expanded={showFilters} aria-controls="audit-filters" onClick={() => setShowFilters((v) => !v)}>
              <SlidersHorizontal aria-hidden />{t("Filters")}{keys.length ? ` (${keys.length})` : ""}
            </Button>
            <SavedViews scope="audit" current={current()} onApply={applyView} />
          </div>
        </div>

        <form id="audit-filters" className={`${showFilters ? "flex" : "hidden"} flex-wrap items-end gap-x-3 gap-y-4 rounded-2xl border bg-card p-4`} onSubmit={(e) => { e.preventDefault(); apply() }}>
          <EntityPicker label={t("Actor")} value={picked.actor} onChange={(actor) => setPicked({ ...picked, actor })} search={searchActors} placeholder={t("Name or email")} />
          <EntityPicker label={t("Merchant")} value={picked.merchant} onChange={(merchant) => setPicked({ ...picked, merchant })} search={searchMerchants} placeholder={t("Business name")} />
          {FILTERS.map((f) => (
            <div key={f.key} className="space-y-1">
              <label className="text-xs text-muted-foreground" htmlFor={`f-${f.key}`}>{t(f.label)}</label>
              <Input id={`f-${f.key}`} className="h-10 w-40" value={draft[f.key] || ""} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
            </div>
          ))}
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground" htmlFor="f-from">{t("From##date")}</label>
            <Input id="f-from" type="date" className="h-10 w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground" htmlFor="f-to">{t("To##date")}</label>
            <Input id="f-to" type="date" className="h-10 w-40" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Button type="submit">{t("Apply")}</Button>
          {dirty && <Button type="button" variant="ghost" onClick={clear}><X aria-hidden />{t("Clear")}</Button>}
        </form>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={load}>{t("Retry")}</Button>
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="max-h-[calc(100vh-16rem)] overflow-auto">
            <Table columns="audit">
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead>{t("Time")}</TableHead>
                  <TableHead>{t("Who")}</TableHead>
                  <TableHead>{t("Action")}</TableHead>
                  <TableHead>{t("Object")}</TableHead>
                  <TableHead>{t("Reason")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && entries.length === 0 && [0, 1, 2, 3, 4].map((i) => <TableRow key={i}><TableCell colSpan={5}><Skeleton className="h-8 w-full" /></TableCell></TableRow>)}
                {!loading && entries.length === 0 && !error && <TableRow className="hover:bg-transparent"><TableCell colSpan={5}><EmptyState icon={ScrollText} title={keys.length ? t("No entries match these filters") : t("Nothing has been recorded yet")} hint={keys.length ? t("Change or clear the filters to see more.") : t("Actions by admins, merchants and the system appear here.")} /></TableCell></TableRow>}
                {entries.map((e) => (
                  <RecordRow key={e.id} data-state={open?.id === e.id ? "selected" : undefined} onOpen={() => setOpen(e)}>
                    <TableCell className="whitespace-nowrap text-sm tabular-nums">{formatDateTime(e.created_at)}</TableCell>
                    <TableCell className="text-sm">
                      <div>{who(e)}</div>
                      <div className="text-xs text-muted-foreground">{e.actor_role ? t(ROLE_LABELS[e.actor_role] ?? e.actor_role) : <span className="capitalize">{t(`${e.actor_kind}##actor`)}</span>}</div>
                    </TableCell>
                    <TableCell className="text-sm" title={e.action}>{actionLabel(e.action)}</TableCell>
                    <TableCell className="text-sm">
                      <div>{e.merchant_name ?? actionLabel(e.entity_type)}</div>
                      <div className="text-xs text-muted-foreground">
                        {e.merchant_name ? `${actionLabel(e.entity_type)} ` : ""}{e.entity_id ? <span className="font-mono">{e.entity_id.slice(0, 8)}</span> : null}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[260px] min-w-0 break-words text-sm text-muted-foreground" title={reasonOf(e.details) || undefined}>{reasonOf(e.details) || "—"}</TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
            <span className="tabular-nums">{total === 0 ? t("0 entries") : t("{from}-{to} of {total}", { from: offset + 1, to: Math.min(offset + PAGE, total), total })}</span>
            <div className="flex gap-2">
              <Button variant="outline" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t("Previous")}</Button>
              <Button variant="outline" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>{t("Next")}</Button>
            </div>
          </div>
        </Card>
      </div>
      <Sheet
        open={Boolean(open)}
        onOpenChange={(o) => { if (!o) setOpen(null) }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {shown ? actionLabel(shown.action) : t("Entry")}
            <span className="rounded-full bg-neutral-surface px-2.5 py-0.5 text-xs font-medium text-neutral-text">{t("Read only")}</span>
          </span>
        }
        description={shown ? `${who(shown)} · ${formatDateTime(shown.created_at)}` : undefined}
      >
        {shown && (
          <div className="space-y-5">
            <div role="group" aria-label={t("Entry details")}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Changes")}</h3>
              {changes.length ? (
                <dl className="divide-y">
                  {changes.map((c, i) => (
                    <div key={`${c.key}-${i}`} className="py-3">
                      <dt className="break-words text-sm font-semibold">{c.key}</dt>
                      <dd className="break-words text-sm text-muted-foreground">{c.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : <p className="py-3 text-sm text-muted-foreground">{t("No field changes were recorded.")}</p>}
            </div>
            <dl className="divide-y">
              {([
                [t("Who"), [who(shown), shown.actor_email && shown.actor_email !== who(shown) ? shown.actor_email : null, shown.actor_role ? t(ROLE_LABELS[shown.actor_role] ?? shown.actor_role) : t(`${shown.actor_kind}##actor`)].filter(Boolean).join(" · "), shown.actor_id],
                [t("Object"), actionLabel(shown.entity_type), shown.entity_id],
                [t("Merchant"), shown.merchant_name ?? (shown.merchant_id ? "" : "-"), shown.merchant_id],
                ...(typeof shown.details?.ip === "string" ? [[t("IP address"), shown.details.ip, null]] : []),
                [t("Action code"), shown.action, null],
                [t("Entry"), String(shown.id), null],
              ] as Array<[string, string, string | null]>).map(([label, value, id]) => (
                <div key={label} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium">
                    {value}
                    {id ? <div className="break-all font-mono text-xs font-normal text-muted-foreground">{id}</div> : null}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-muted-foreground">{t("Audit entries cannot be edited or deleted.")}</p>
          </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
