"use client"

import { useCallback, useEffect, useState } from "react"
import { Plus, FileCheck2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { EmptyState } from "@/components/office/empty-state"
import { RequirementsEditor, validateRequirements, type KybRequirements } from "@/components/merchants/requirements-editor"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { api, jsonBody, formatDate } from "@/components/merchants/merchant-lib"

interface Rule { id: string; country: string; service_line: "food" | "mart"; tier: number; requirements: Partial<KybRequirements>; active: boolean; applies_from: string }
interface Draft { country: string; service_line: string; tier: string; requirements: KybRequirements; active: boolean }

const EMPTY: Draft = { country: "*", service_line: "food", tier: "1", requirements: { fields: [], documents: [] }, active: false }
const lineLabel = (l: string) => (l === "food" ? "Food" : "Mart")

/** Extra things a Food or Mart store must provide, on top of the country profile. New sign-ups only. */
export function LineRequirements({ editable }: { editable: boolean }) {
  const [rules, setRules] = useState<Rule[] | null>(null)
  const [available, setAvailable] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const r = await api<{ available: boolean; rules: Rule[] }>("/api/admin/kyb-profiles/lines")
    if (r.ok) { setRules(r.data.rules || []); setAvailable(r.data.available !== false); setError(null) }
    else { setRules([]); setError(r.error) }
  }, [])
  useEffect(() => { void load() }, [load])

  const openEdit = (rule: Rule) => {
    setIsNew(false); setFormError(null)
    setDraft({ country: rule.country, service_line: rule.service_line, tier: String(rule.tier), requirements: { fields: rule.requirements?.fields || [], documents: rule.requirements?.documents || [] }, active: rule.active })
  }

  const save = async () => {
    if (!draft) return
    const country = draft.country.trim().toUpperCase()
    const invalid = validateRequirements(country, draft.requirements)
    if (invalid) { setFormError(invalid); return }
    setSaving(true); setFormError(null)
    const r = await api("/api/admin/kyb-profiles/lines", jsonBody("PUT", { country, service_line: draft.service_line, tier: Number(draft.tier), requirements: draft.requirements, active: draft.active }))
    setSaving(false)
    if (!r.ok) { setFormError(r.error); return }
    setDraft(null)
    await load()
  }

  return (
    <section className="space-y-3" aria-label="Food and Mart requirements">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">Food and Mart requirements</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">Added to the profile above. A rule applies only to stores that sign up after it is switched on.</p>
        </div>
        {editable && available ? (
          <Button variant="outline" onClick={() => { setIsNew(true); setFormError(null); setDraft(EMPTY) }}><Plus aria-hidden />New requirement</Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
          <span>{error}</span><Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
        </p>
      ) : null}
      {!available ? (
        <p role="status" className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">Food and Mart requirements are not switched on yet: their database update has not been run.</p>
      ) : rules && !error ? (
        <Card className="gap-0 overflow-hidden py-0">
          {rules.length === 0 ? (
            <EmptyState icon={FileCheck2} title="No extra requirements" hint="Every store provides only what its country profile asks for." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Line</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead className="text-right">Fields</TableHead>
                  <TableHead className="text-right">Documents</TableHead>
                  <TableHead>Applies from</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((r) => (
                  <RecordRow key={r.id} onOpen={() => openEdit(r)}>
                    <TableCell className="font-medium">{lineLabel(r.service_line)}</TableCell>
                    <TableCell>{r.country === "*" ? "All countries (*)" : r.country}</TableCell>
                    <TableCell className="tabular-nums">Tier {r.tier}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.requirements?.fields?.length || 0}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.requirements?.documents?.length || 0}</TableCell>
                    <TableCell className="text-muted-foreground">{r.active ? formatDate(r.applies_from) : "-"}</TableCell>
                    <TableCell><MerchantStatusBadge status={r.active ? "live" : "paused"} /></TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      ) : null}

      <Sheet
        open={!!draft}
        onOpenChange={(o) => { if (!o) setDraft(null) }}
        size="lg"
        title={isNew ? "New Food or Mart requirement" : "Food or Mart requirement"}
        description="Saving replaces the rule for this country, line and tier."
        footer={
          <>
            <Button variant="outline" onClick={() => setDraft(null)}>{editable ? "Cancel" : "Close"}</Button>
            {editable ? <Button disabled={saving} onClick={() => void save()}>{saving ? "Saving..." : "Save requirement"}</Button> : null}
          </>
        }
      >
        {draft ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="line-line" className="text-xs text-muted-foreground">Line</Label>
                <Select value={draft.service_line} disabled={!editable || !isNew} onValueChange={(v) => setDraft({ ...draft, service_line: v })}>
                  <SelectTrigger id="line-line" className="h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="food">Food</SelectItem><SelectItem value="mart">Mart</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="line-country" className="text-xs text-muted-foreground">Country</Label>
                <Input id="line-country" className="h-10" maxLength={2} placeholder="* or RU" value={draft.country} disabled={!editable || !isNew} onChange={(e) => setDraft({ ...draft, country: e.target.value.toUpperCase() })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="line-tier" className="text-xs text-muted-foreground">Tier</Label>
                <Select value={draft.tier} disabled={!editable || !isNew} onValueChange={(v) => setDraft({ ...draft, tier: v })}>
                  <SelectTrigger id="line-tier" className="h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="1">Tier 1 (individual)</SelectItem><SelectItem value="2">Tier 2 (registered business)</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={draft.active} disabled={!editable} onCheckedChange={(c) => setDraft({ ...draft, active: c === true })} />Active for new sign-ups</label>
            <RequirementsEditor value={draft.requirements} readOnly={!editable} onChange={(requirements) => setDraft({ ...draft, requirements })} />
            {formError ? <p role="alert" className="text-sm text-destructive-text">{formError}</p> : null}
          </div>
        ) : null}
      </Sheet>
    </section>
  )
}
