"use client"

import { useCallback, useEffect, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Check } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { RatesFeesTabs } from "@/components/finance/rates-fees-tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Skeleton } from "@/components/ui/skeleton"
import { isPendingApproval } from "@/lib/pending-approval"
import { PageHeader } from "@/components/office/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, formatDateTime, jsonBody } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"

interface Limit { level: number; currency: string; monthly_amount: number; daily_amount: number | null; min_per_transfer: number | null; max_per_transfer: number | null; updated_at: string }
interface Draft { currency: string; monthly: string; daily: string; min: string; max: string }

const LEVELS = [
  { level: 1, name: "Standard", note: "Everyone who can send" },
  { level: 2, name: "Plus", note: "Paid plan, not sold yet: applies to no one" },
  { level: 3, name: "Max", note: "Paid plan, not sold yet: applies to no one" },
]
const blank: Draft = { currency: "", monthly: "", daily: "", min: "", max: "" }

export default function SendLimitsPage() {
  const { can } = usePermissions()
  const canEdit = can("settings.manage")
  const [limits, setLimits] = useState<Limit[]>([])
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [saved, setSaved] = useState<number | null>(null)
  const [openLevel, setOpenLevel] = useState<number | null>(null)
  const lastLevel = useLastValue(openLevel)

  const load = useCallback(async () => {
    const res = await api<{ limits: Limit[] }>("/api/admin/send-limits")
    if (res.ok) {
      setLimits(res.data.limits)
      const d: Record<number, Draft> = {}
      for (const l of LEVELS) {
        const row = res.data.limits.find((x) => x.level === l.level)
        d[l.level] = row ? { currency: row.currency, monthly: String(row.monthly_amount), daily: row.daily_amount == null ? "" : String(row.daily_amount), min: row.min_per_transfer == null ? "" : String(row.min_per_transfer), max: row.max_per_transfer == null ? "" : String(row.max_per_transfer) } : blank
      }
      setDrafts(d)
      setError(null)
    } else setError(res.error)
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const set = (level: number, k: keyof Draft, v: string) => { setSaved(null); setDrafts((d) => ({ ...d, [level]: { ...(d[level] || blank), [k]: v } })) }

  const save = async (level: number) => {
    const d = drafts[level] || blank
    setBusy(level); setError(null)
    const res = await api("/api/admin/send-limits", jsonBody("PUT", { level, currency: d.currency.trim(), monthlyAmount: d.monthly.trim(), dailyAmount: d.daily.trim(), minPerTransfer: d.min.trim(), maxPerTransfer: d.max.trim() }))
    setBusy(null)
    if (res.ok) { setSaved(isPendingApproval(res.data) ? null : level); await load() } else setError(res.error)
  }
  const remove = async (level: number) => {
    setBusy(level); setError(null)
    const res = await api("/api/admin/send-limits", jsonBody("PUT", { level, remove: true }))
    setBusy(null)
    if (res.ok) { setSaved(null); await load() } else setError(res.error)
  }

  const anySet = limits.length > 0

  const field = "h-10"
  const sheetPlan = LEVELS.find((l) => l.level === lastLevel)
  const sheetRow = limits.find((x) => x.level === lastLevel)
  const sheetDraft = (lastLevel != null ? drafts[lastLevel] : undefined) || blank
  const amount = (row: Limit | undefined, v: number | null | undefined) => (row && v != null ? `${v.toLocaleString("en-US")} ${row.currency}` : "-")
  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Limits" description="How much a customer can send per day and per calendar month (Moscow time), by plan. A limit applies to transfers sent in its own currency. A plan with no limit is not capped." />
        <RatesFeesTabs current="/limits" />
        {!loading && !anySet && !error ? <p role="status" className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">No limits are set, so sending is not capped. Enter the amounts compliance has approved below.</p> : null}
        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
          </div>
        ) : null}
        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading send limits">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : (
          <Card className="gap-0 overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead className="text-right">Per transfer</TableHead>
                  <TableHead className="text-right">Per month</TableHead>
                  <TableHead className="text-right">Per day</TableHead>
                  <TableHead>Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {LEVELS.map(({ level, name, note }) => {
                  const row = limits.find((x) => x.level === level)
                  return (
                    <RecordRow key={level} data-state={openLevel === level ? "selected" : undefined} onOpen={() => { setError(null); setSaved(null); setOpenLevel(level) }}>
                      <TableCell className="min-w-44"><div className="font-medium">{name}</div><div className="text-xs text-muted-foreground">{note}</div></TableCell>
                      <TableCell className="whitespace-nowrap text-right tabular-nums">
                        <div>{amount(row, row?.max_per_transfer)}</div>
                        {row?.min_per_transfer != null ? <div className="text-xs text-muted-foreground">Min {amount(row, row.min_per_transfer)}</div> : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right tabular-nums">{amount(row, row?.monthly_amount)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right tabular-nums">{amount(row, row?.daily_amount)}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{row ? formatDateTime(row.updated_at) : "No limit set"}</TableCell>
                    </RecordRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
      <Sheet
        open={openLevel != null}
        onOpenChange={(o) => { if (!o) setOpenLevel(null) }}
        title={
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span>{`${sheetPlan?.name ?? ""} limit`}</span>
            <Badge variant="outline" className={sheetRow ? "border-transparent bg-success-surface text-success-text" : "border-transparent bg-warning-surface text-warning-text"}>{sheetRow ? "Set" : "Not set"}</Badge>
          </span>
        }
        description={sheetPlan?.note}
        footer={sheetPlan && canEdit ? (
          <>
            {saved === sheetPlan.level ? <span role="status" className="inline-flex w-full items-center gap-1 text-sm text-success-text"><Check className="size-4" aria-hidden />Saved</span> : null}
            {sheetRow ? <Button variant="secondary" size="lg" className="flex-1 bg-destructive-surface text-destructive-text hover:bg-destructive-surface/80" disabled={busy === sheetPlan.level} onClick={() => void remove(sheetPlan.level)}>Remove limit</Button> : null}
            <Button size="lg" className="flex-1" disabled={busy === sheetPlan.level || !sheetDraft.currency || !sheetDraft.monthly} onClick={() => void save(sheetPlan.level)}>{busy === sheetPlan.level ? "Saving…" : "Save"}</Button>
          </>
        ) : null}
      >
        {sheetPlan && (
          <div className="space-y-4">
            {error ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{error}</p> : null}
            <p className="text-sm text-muted-foreground">{sheetRow ? `Updated ${formatDateTime(sheetRow.updated_at)}` : "No limit set"}</p>
            <div className="space-y-3">
              <div className="space-y-1.5"><Label htmlFor="limit-cur">Currency</Label><Input id="limit-cur" className={field} value={sheetDraft.currency} maxLength={3} placeholder="RUB" disabled={!canEdit} onChange={(e) => set(sheetPlan.level, "currency", e.target.value.toUpperCase())} /></div>
              {([
                ["limit-max", "Max per transfer", "max", "Optional"],
                ["limit-min", "Min per transfer", "min", "Optional"],
                ["limit-month", "Per month", "monthly", "50000"],
                ["limit-day", "Per day", "daily", "Optional"],
              ] as const).map(([id, label, key, placeholder]) => (
                <div key={id} className="space-y-1.5">
                  <Label htmlFor={id}>{label}</Label>
                  <div className="relative">
                    {sheetDraft.currency ? <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{sheetDraft.currency}</span> : null}
                    <Input id={id} className={`${field} tabular-nums ${sheetDraft.currency ? "pl-14" : ""}`} value={sheetDraft[key]} inputMode="decimal" placeholder={placeholder} disabled={!canEdit} onChange={(e) => set(sheetPlan.level, key, e.target.value)} />
                  </div>
                </div>
              ))}
            </div>
            {!canEdit ? <p className="text-sm text-muted-foreground">You can view limits but not change them.</p> : null}
          </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
