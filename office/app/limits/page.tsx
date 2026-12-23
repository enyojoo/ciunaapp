"use client"

import { useCallback, useEffect, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Check } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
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
    if (res.ok) { setSaved(level); await load() } else setError(res.error)
  }
  const remove = async (level: number) => {
    setBusy(level); setError(null)
    const res = await api("/api/admin/send-limits", jsonBody("PUT", { level, remove: true }))
    setBusy(null)
    if (res.ok) { setSaved(null); await load() } else setError(res.error)
  }

  const anySet = limits.length > 0

  const field = "h-10"
  return (
    <OfficeDashboardLayout>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <PageHeader title="Send limits" description="How much a customer can send per day and per calendar month (Moscow time), by plan. A limit applies to transfers sent in its own currency. A plan with no limit is not capped." />
        {!loading && !anySet && !error ? <p role="status" className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">No limits are set, so sending is not capped. Enter the amounts compliance has approved below.</p> : null}
        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
          </div>
        ) : null}
        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading send limits">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 w-full rounded-xl" />)}
          </div>
        ) : LEVELS.map(({ level, name, note }) => {
          const d = drafts[level] || blank
          const row = limits.find((x) => x.level === level)
          return (
            <Card key={level} className="gap-4 py-5">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 px-5">
                <div><h2 className="font-semibold">{name}</h2><p className="text-sm text-muted-foreground">{note}</p></div>
                <span className="text-xs text-muted-foreground">{row ? `Updated ${formatDateTime(row.updated_at)}` : "No limit set"}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 px-5 sm:grid-cols-5">
                <div className="space-y-1.5"><Label htmlFor={`cur-${level}`} className="text-xs text-muted-foreground">Currency</Label><Input id={`cur-${level}`} className={field} value={d.currency} maxLength={3} placeholder="RUB" disabled={!canEdit} onChange={(e) => set(level, "currency", e.target.value.toUpperCase())} /></div>
                <div className="space-y-1.5"><Label htmlFor={`day-${level}`} className="text-xs text-muted-foreground">Per day</Label><Input id={`day-${level}`} className={`${field} tabular-nums`} value={d.daily} inputMode="decimal" placeholder="Optional" disabled={!canEdit} onChange={(e) => set(level, "daily", e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`mon-${level}`} className="text-xs text-muted-foreground">Per month</Label><Input id={`mon-${level}`} className={`${field} tabular-nums`} value={d.monthly} inputMode="decimal" placeholder="50000" disabled={!canEdit} onChange={(e) => set(level, "monthly", e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`min-${level}`} className="text-xs text-muted-foreground">Min per transfer</Label><Input id={`min-${level}`} className={`${field} tabular-nums`} value={d.min} inputMode="decimal" placeholder="Optional" disabled={!canEdit} onChange={(e) => set(level, "min", e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`max-${level}`} className="text-xs text-muted-foreground">Max per transfer</Label><Input id={`max-${level}`} className={`${field} tabular-nums`} value={d.max} inputMode="decimal" placeholder="Optional" disabled={!canEdit} onChange={(e) => set(level, "max", e.target.value)} /></div>
              </div>
              {canEdit ? (
                <div className="flex flex-wrap items-center justify-end gap-2 px-5">
                  {saved === level ? <span role="status" className="mr-auto inline-flex items-center gap-1 text-sm text-success-text"><Check className="size-4" aria-hidden />Saved</span> : null}
                  {row ? <Button variant="outline" disabled={busy === level} onClick={() => void remove(level)}>Remove limit</Button> : null}
                  <Button disabled={busy === level || !d.currency || !d.monthly} onClick={() => void save(level)}>{busy === level ? "Saving…" : "Save"}</Button>
                </div>
              ) : <p className="px-5 text-sm text-muted-foreground">You can view limits but not change them.</p>}
            </Card>
          )
        })}
      </div>
    </OfficeDashboardLayout>
  )
}
