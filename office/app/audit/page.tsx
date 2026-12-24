"use client"

import { useCallback, useEffect, useState } from "react"
import { Download, ScrollText, X } from "lucide-react"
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
import { DetailRow } from "@/components/finance/finance-ui"
import { ROLE_LABELS } from "@/lib/office-nav"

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
    for (const k of ["entity_type", "action", "entity_id", "actor_id", "merchant_id", "from", "to"]) if (str(k)) next[k] = str(k)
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
    return r.ok ? r.data.actors.map((a) => ({ id: a.id, label: a.name || a.email, sub: a.name ? `${a.email} · ${ROLE_LABELS[a.role] ?? a.role}` : ROLE_LABELS[a.role] ?? a.role })) : []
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
      if (!res.ok) { setError(res.status === 403 ? "Your role can't export the audit log." : "Export failed. Try again."); return }
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement("a")
      a.href = url; a.download = `audit-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
    } catch { setError("Export failed. Try again.") } finally { setExporting(false) }
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Audit log"
          description="Append-only record of admin, merchant and system actions."
          actions={<Button type="button" variant="outline" disabled={exporting} onClick={exportCsv}><Download aria-hidden />{exporting ? "Exporting…" : "Export CSV"}</Button>}
        />

        <form className="flex flex-wrap items-end gap-x-3 gap-y-4" onSubmit={(e) => { e.preventDefault(); apply() }}>
          <EntityPicker label="Actor" value={picked.actor} onChange={(actor) => setPicked({ ...picked, actor })} search={searchActors} placeholder="Name or email" />
          <EntityPicker label="Merchant" value={picked.merchant} onChange={(merchant) => setPicked({ ...picked, merchant })} search={searchMerchants} placeholder="Business name" />
          {FILTERS.map((f) => (
            <div key={f.key} className="space-y-1">
              <label className="text-xs text-muted-foreground" htmlFor={`f-${f.key}`}>{f.label}</label>
              <Input id={`f-${f.key}`} className="h-10 w-40" value={draft[f.key] || ""} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
            </div>
          ))}
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground" htmlFor="f-from">From</label>
            <Input id="f-from" type="date" className="h-10 w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground" htmlFor="f-to">To</label>
            <Input id="f-to" type="date" className="h-10 w-40" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Button type="submit">Apply</Button>
          {(Object.keys(applied).length > 0 || Object.values(draft).some(Boolean) || picked.actor || picked.merchant || from || to) && (
            <Button type="button" variant="ghost" onClick={clear}><X aria-hidden />Clear</Button>
          )}
          <SavedViews scope="audit" current={current()} onApply={applyView} />
        </form>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={load}>Retry</Button>
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="max-h-[calc(100vh-18rem)] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Merchant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && entries.length === 0 && [0, 1, 2, 3, 4].map((i) => <TableRow key={i}><TableCell colSpan={5}><Skeleton className="h-8 w-full" /></TableCell></TableRow>)}
                {!loading && entries.length === 0 && !error && <TableRow className="hover:bg-transparent"><TableCell colSpan={5}><EmptyState icon={ScrollText} title={Object.keys(applied).length ? "No entries match these filters" : "Nothing has been recorded yet"} hint={Object.keys(applied).length ? "Change or clear the filters to see more." : "Actions by admins, merchants and the system appear here."} /></TableCell></TableRow>}
                {entries.map((e) => (
                  <RecordRow key={e.id} onOpen={() => setOpen(e)}>
                    <TableCell className="whitespace-nowrap text-sm">{formatDateTime(e.created_at)}</TableCell>
                    <TableCell className="text-sm">
                      <span className="capitalize">{e.actor_kind}</span>{e.actor_role ? <span className="ml-1.5 inline-flex items-center rounded-full bg-primary-tint px-2 py-0.5 text-xs font-medium text-primary-text">{ROLE_LABELS[e.actor_role] ?? e.actor_role}</span> : null}
                      {e.actor_name || e.actor_email ? (
                        <div className="font-medium">{e.actor_name || e.actor_email}{e.actor_name && e.actor_email ? <span className="block text-xs font-normal text-muted-foreground">{e.actor_email}</span> : null}</div>
                      ) : e.actor_id ? <div className="font-mono text-xs text-muted-foreground">{e.actor_id.slice(0, 8)}</div> : null}
                    </TableCell>
                    <TableCell className="font-mono text-xs" title={e.action}>{e.action}</TableCell>
                    <TableCell className="text-sm">{e.entity_type}{e.entity_id && <div className="font-mono text-xs text-muted-foreground">{e.entity_id.slice(0, 8)}</div>}</TableCell>
                    <TableCell className="text-sm">{e.merchant_name ?? (e.merchant_id ? <span className="font-mono text-xs">{e.merchant_id.slice(0, 8)}</span> : "-")}</TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
            <span className="tabular-nums">{total === 0 ? "0 entries" : `${offset + 1}-${Math.min(offset + PAGE, total)} of ${total}`}</span>
            <div className="flex gap-2">
              <Button variant="outline" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
              <Button variant="outline" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>Next</Button>
            </div>
          </div>
        </Card>
      </div>
      <Sheet
        open={Boolean(open)}
        onOpenChange={(o) => { if (!o) setOpen(null) }}
        title={<span className="font-mono text-base">{shown?.action}</span>}
        description={shown ? formatDateTime(shown.created_at) : undefined}
      >
        {shown && (
          <div className="space-y-4">
            <dl className="divide-y">
              <DetailRow label="Actor">
                <span className="capitalize">{shown.actor_kind}</span>{shown.actor_role ? ` · ${ROLE_LABELS[shown.actor_role] ?? shown.actor_role}` : ""}
                {shown.actor_name || shown.actor_email ? <div>{[shown.actor_name, shown.actor_email].filter(Boolean).join(" · ")}</div> : null}
                {shown.actor_id ? <div className="font-mono text-xs text-muted-foreground">{shown.actor_id}</div> : null}
              </DetailRow>
              <DetailRow label="Entity">
                {shown.entity_type}
                {shown.entity_id ? <div className="font-mono text-xs text-muted-foreground">{shown.entity_id}</div> : null}
              </DetailRow>
              <DetailRow label="Merchant">
                {shown.merchant_name ?? (shown.merchant_id ? null : "-")}
                {shown.merchant_id ? <div className="font-mono text-xs text-muted-foreground">{shown.merchant_id}</div> : null}
              </DetailRow>
              <DetailRow label="Entry">{shown.id}</DetailRow>
            </dl>
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-muted-foreground">What changed</h3>
              <pre className="overflow-auto rounded-md bg-muted p-3 text-xs" tabIndex={0} aria-label="Entry details">{JSON.stringify(shown.details, null, 2)}</pre>
            </div>
          </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
