"use client"

import { Toast } from "@/components/ui/toast"
import { useCallback, useEffect, useMemo, useState } from "react"
import { Plus, FileCheck2 } from "lucide-react"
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { RequirementsEditor, validateRequirements, type KybRequirements } from "@/components/merchants/requirements-editor"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { LineRequirements } from "@/components/merchants/line-requirements"
import { t } from "@/lib/i18n"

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
    setNotice(t("Saved {country} tier {tier}.", { country, tier: draft.tier }))
    load()
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("KYB requirements")}
          description={`${t("What a merchant must provide, by country, type and tier. A country of * is the fallback.")}${editable ? "" : ` ${t("You have read-only access.")}`}`}
          actions={editable ? (
            <Button onClick={() => { setIsNew(true); setFormError(null); setDraft(EMPTY) }}>
              <Plus aria-hidden />{t("New profile")}
            </Button>
          ) : null}
        />

        <Toast message={notice} />
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>{t("Retry")}</Button>
          </div>
        )}
        {loading && (
          <div className="space-y-4" aria-busy="true" aria-label={t("Loading KYB profiles")}>
            {[0, 1].map((i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
          </div>
        )}
        {!loading && !error && groups.length === 0 && (
          <Card className="py-0"><EmptyState icon={FileCheck2} title={t("No KYB profiles yet")} hint={t("A profile sets which fields and documents a merchant must provide.")} /></Card>
        )}

        {!loading && groups.length > 0 && (
          <Card className="gap-0 overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Country")}</TableHead>
                  <TableHead>{t("Profile")}</TableHead>
                  <TableHead>{t("Type")}</TableHead>
                  <TableHead>{t("Tier")}</TableHead>
                  <TableHead className="text-right">{t("Fields")}</TableHead>
                  <TableHead className="text-right">{t("Documents")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.flatMap(([country, list]) => list.map((p) => (
                  <RecordRow key={p.id} onOpen={() => openEdit(p)}>
                    <TableCell className="whitespace-nowrap">{country === "*" ? t("All other countries (*)") : country}</TableCell>
                    <TableCell>
                      <div className="font-medium">{p.label}</div>
                      {p.sanctions_check ? <div className="text-xs text-muted-foreground">{t("Sanctions check")}</div> : null}
                    </TableCell>
                    <TableCell className="capitalize">{p.merchant_type === "*" ? t("All types") : t(`${p.merchant_type}##type`)}</TableCell>
                    <TableCell className="tabular-nums">{t("Tier {n}", { n: p.tier })}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.requirements?.fields?.length || 0}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.requirements?.documents?.length || 0}</TableCell>
                    <TableCell><MerchantStatusBadge status={p.active ? "live" : "paused"} /></TableCell>
                  </RecordRow>
                )))}
              </TableBody>
            </Table>
          </Card>
        )}

        <LineRequirements editable={editable} />
      </div>

      <Sheet
        open={!!draft}
        onOpenChange={(o) => { if (!o) setDraft(null) }}
        size="lg"
        title={isNew ? t("New KYB profile") : editable ? t("Edit KYB profile") : t("KYB profile")}
        description={t("Saving replaces the profile for this country, type and tier.")}
        footer={
          <>
            <Button variant="outline" onClick={() => setDraft(null)}>{editable ? t("Cancel") : t("Close")}</Button>
            {editable && <Button disabled={saving} onClick={save}>{saving ? t("Saving...") : t("Save profile")}</Button>}
          </>
        }
      >
          {draft && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="kyb-country" className="text-xs text-muted-foreground">{t("Country")}</Label>
                  <Input id="kyb-country" className="h-10" value={draft.country} maxLength={2} placeholder={t("* or RU")} disabled={!editable || !isNew} onChange={(e) => setDraft({ ...draft, country: e.target.value.toUpperCase() })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kyb-type" className="text-xs text-muted-foreground">{t("Type")}</Label>
                  <Select value={draft.merchant_type} disabled={!editable || !isNew} onValueChange={(v) => setDraft({ ...draft, merchant_type: v })}>
                    <SelectTrigger id="kyb-type" className="h-10 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="*">{t("All types")}</SelectItem>
                      <SelectItem value="store">{t("Store")}</SelectItem>
                      <SelectItem value="expert">{t("Expert")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kyb-tier" className="text-xs text-muted-foreground">{t("Tier")}</Label>
                  <Select value={draft.tier} disabled={!editable || !isNew} onValueChange={(v) => setDraft({ ...draft, tier: v })}>
                    <SelectTrigger id="kyb-tier" className="h-10 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">{t("Tier 1 (individual)")}</SelectItem>
                      <SelectItem value="2">{t("Tier 2 (registered business)")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kyb-label" className="text-xs text-muted-foreground">{t("Label")}</Label>
                  <Input id="kyb-label" className="h-10" value={draft.label} disabled={!editable} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
                </div>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
                <label className="flex items-center gap-2"><Checkbox checked={draft.sanctions_check} disabled={!editable} onCheckedChange={(c) => setDraft({ ...draft, sanctions_check: c === true })} />{t("Sanctions check")}</label>
                <label className="flex items-center gap-2"><Checkbox checked={draft.active} disabled={!editable} onCheckedChange={(c) => setDraft({ ...draft, active: c === true })} />{t("Active")}</label>
              </div>
              <RequirementsEditor value={draft.requirements} readOnly={!editable} onChange={(requirements) => setDraft({ ...draft, requirements })} />
              {formError && <p className="text-sm text-destructive-text" role="alert">{formError}</p>}
            </div>
          )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
