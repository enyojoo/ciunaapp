"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Plus, FileCheck2, ChevronRight } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Label } from "@/components/ui/label"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { RequirementsEditor, validateRequirements, type KybRequirements } from "@/components/merchants/requirements-editor"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"

interface Profile {
  id: string
  country: string
  merchant_type: string
  tier: number
  label: string
  requirements: KybRequirements
  sanctions_check: boolean
  active: boolean
}

interface Draft {
  country: string
  merchant_type: string
  tier: string
  label: string
  requirements: KybRequirements
  sanctions_check: boolean
  active: boolean
}

const EMPTY: Draft = {
  country: "", merchant_type: "*", tier: "1", label: "",
  requirements: { fields: [], documents: [] }, sanctions_check: true, active: true,
}

export default function KybPage() {
  const { can } = usePermissions()
  const editable = can("kyb.manage")
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await api<{ profiles: Profile[] }>("/api/admin/kyb-profiles")
    if (res.ok) { setProfiles(res.data.profiles); setError(null) } else setError(res.error)
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const groups = useMemo(() => {
    const m = new Map<string, Profile[]>()
    profiles.forEach((p) => m.set(p.country, [...(m.get(p.country) || []), p]))
    return Array.from(m.entries()).sort(([a], [b]) => (a === "*" ? -1 : b === "*" ? 1 : a.localeCompare(b)))
  }, [profiles])

  const openEdit = (p: Profile) => {
    setIsNew(false); setFormError(null)
    setDraft({
      country: p.country, merchant_type: p.merchant_type, tier: String(p.tier), label: p.label,
      requirements: { fields: p.requirements?.fields || [], documents: p.requirements?.documents || [] },
      sanctions_check: p.sanctions_check, active: p.active,
    })
  }

  const save = async () => {
    if (!draft) return
    const country = draft.country.trim().toUpperCase()
    const invalid = validateRequirements(country, draft.requirements)
    if (invalid) { setFormError(invalid); return }
    setSaving(true); setFormError(null)
    const res = await api("/api/admin/kyb-profiles", jsonBody("PUT", {
      country, merchant_type: draft.merchant_type, tier: Number(draft.tier), label: draft.label.trim(),
      requirements: draft.requirements, sanctions_check: draft.sanctions_check, active: draft.active,
    }))
    setSaving(false)
    if (!res.ok) { setFormError(res.error); return }
    setDraft(null)
    setNotice(`Saved ${country} tier ${draft.tier}.`)
    load()
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="KYB requirements"
          description={`What a merchant must provide, by country, type and tier. A country of * is the fallback.${editable ? "" : " You have read-only access."}`}
          actions={editable ? (
            <Button onClick={() => { setIsNew(true); setFormError(null); setDraft(EMPTY) }}>
              <Plus aria-hidden />New profile
            </Button>
          ) : null}
        />

        {notice && <p className="rounded-md bg-success-surface px-3 py-2 text-sm text-success-text" role="status">{notice}</p>}
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
          </div>
        )}
        {loading && (
          <div className="space-y-4" aria-busy="true" aria-label="Loading KYB profiles">
            {[0, 1].map((i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
          </div>
        )}
        {!loading && !error && groups.length === 0 && (
          <Card className="py-0"><EmptyState icon={FileCheck2} title="No KYB profiles yet" hint="A profile sets which fields and documents a merchant must provide." /></Card>
        )}

        {!loading && groups.map(([country, list]) => (
          <Card key={country} className="gap-0 overflow-hidden py-0">
            <h2 className="border-b bg-muted/40 px-4 py-2.5 text-sm font-semibold">{country === "*" ? "All other countries (*)" : country}</h2>
            <ul className="divide-y">
              {list.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => openEdit(p)} className="flex min-h-14 w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50">
                    <div className="min-w-0 flex-1 basis-48">
                      <div className="truncate text-sm font-medium" title={p.label}>{p.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.requirements?.fields?.length || 0} fields {"•"} {p.requirements?.documents?.length || 0} documents
                        {p.sanctions_check ? " • sanctions check" : ""}
                      </div>
                    </div>
                    <span className="text-xs capitalize text-muted-foreground">{p.merchant_type === "*" ? "All types" : p.merchant_type}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">Tier {p.tier}</span>
                    <MerchantStatusBadge status={p.active ? "live" : "paused"} className="min-w-14 justify-center" />
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => { if (!o) setDraft(null) }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{isNew ? "New KYB profile" : editable ? "Edit KYB profile" : "KYB profile"}</DialogTitle>
            <DialogDescription>Saving replaces the profile for this country, type and tier.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <Label htmlFor="kyb-country" className="text-xs text-muted-foreground">Country</Label>
                  <Input id="kyb-country" className="h-10" value={draft.country} maxLength={2} placeholder="* or RU" disabled={!editable || !isNew} onChange={(e) => setDraft({ ...draft, country: e.target.value.toUpperCase() })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kyb-type" className="text-xs text-muted-foreground">Type</Label>
                  <Select value={draft.merchant_type} disabled={!editable || !isNew} onValueChange={(v) => setDraft({ ...draft, merchant_type: v })}>
                    <SelectTrigger id="kyb-type" className="h-10 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="*">All types</SelectItem>
                      <SelectItem value="store">Store</SelectItem>
                      <SelectItem value="expert">Expert</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kyb-tier" className="text-xs text-muted-foreground">Tier</Label>
                  <Select value={draft.tier} disabled={!editable || !isNew} onValueChange={(v) => setDraft({ ...draft, tier: v })}>
                    <SelectTrigger id="kyb-tier" className="h-10 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Tier 1 (individual)</SelectItem>
                      <SelectItem value="2">Tier 2 (registered business)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kyb-label" className="text-xs text-muted-foreground">Label</Label>
                  <Input id="kyb-label" className="h-10" value={draft.label} disabled={!editable} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
                </div>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
                <label className="flex items-center gap-2"><Checkbox checked={draft.sanctions_check} disabled={!editable} onCheckedChange={(c) => setDraft({ ...draft, sanctions_check: c === true })} />Sanctions check</label>
                <label className="flex items-center gap-2"><Checkbox checked={draft.active} disabled={!editable} onCheckedChange={(c) => setDraft({ ...draft, active: c === true })} />Active</label>
              </div>
              <RequirementsEditor value={draft.requirements} readOnly={!editable} onChange={(requirements) => setDraft({ ...draft, requirements })} />
              {formError && <p className="text-sm text-destructive-text" role="alert">{formError}</p>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>{editable ? "Cancel" : "Close"}</Button>
            {editable && <Button disabled={saving} onClick={save}>{saving ? "Saving..." : "Save profile"}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </OfficeDashboardLayout>
  )
}
