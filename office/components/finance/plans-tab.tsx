"use client"

import { PENDING_TEXT, isPendingApproval } from "@/lib/pending-approval"
import { useEffect, useState } from "react"
import { Layers, Pencil, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { EmptyState } from "@/components/office/empty-state"
import { ErrorBanner, MerchantSearch, Pill, type MerchantHit } from "./finance-ui"
import { CURRENCIES, fapi, formatMoney, jsonBody } from "./finance-lib"
import type { PlanRow } from "./fee-types"
import { t } from "@/lib/i18n"

function PlanDialog({ open, plan, onOpenChange, onSaved }: { open: boolean; plan: PlanRow | null; onOpenChange: (o: boolean) => void; onSaved: (m: string) => void }) {
  const [name, setName] = useState("")
  const [pct, setPct] = useState("")
  const [monthly, setMonthly] = useState("0")
  const [currency, setCurrency] = useState("RUB")
  const [active, setActive] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    setName(plan?.name || ""); setPct(plan?.commission_percent != null ? String(plan.commission_percent) : "")
    setMonthly(plan ? String(plan.monthly_fee) : "0"); setCurrency(plan?.currency || "RUB"); setActive(plan?.active ?? true); setError(null)
  }, [open, plan])

  const p = pct.trim() === "" ? null : Number(pct)
  const m = Number(monthly || 0)
  const problem =
    name.trim().length < 2 ? t("Enter a plan name (at least 2 characters).")
    : p !== null && (!Number.isFinite(p) || p < 0 || p > 100) ? t("Percent must be between 0 and 100.")
    : !Number.isFinite(m) || m < 0 ? t("Monthly fee must be zero or more.")
    : null

  const save = async () => {
    if (problem) { setError(problem); return }
    setBusy(true); setError(null)
    const res = await fapi("/api/admin/fee-plans", jsonBody("PUT", { id: plan?.id, name: name.trim(), commission_percent: p, monthly_fee: m, currency, active }))
    setBusy(false)
    if (!res.ok) { setError(res.error); return }
    onOpenChange(false); onSaved(isPendingApproval(res.data) ? t(PENDING_TEXT) : plan ? t("Plan updated.") : t("Plan created."))
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={plan ? t("Edit plan") : t("New plan")}
      description={t("A plan sets a commission percent for the merchants assigned to it. A merchant-specific rule still overrides it.")}
      bodyClassName="space-y-4"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>{t("Cancel")}</Button>
          <Button className="bg-primary text-primary-foreground" disabled={busy || !!problem} onClick={save}>{busy ? t("Saving...") : t("Save plan")}</Button>
        </>
      }
    >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="plan-name">{t("Name##plan")}</Label><Input id="plan-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="plan-pct">{t("Commission (%)")}</Label><Input id="plan-pct" inputMode="decimal" className="tabular-nums" value={pct} onChange={(e) => setPct(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="plan-fee">{t("Monthly fee")}</Label><Input id="plan-fee" inputMode="decimal" className="tabular-nums" value={monthly} onChange={(e) => setMonthly(e.target.value)} /></div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-cur">{t("Monthly fee currency")}</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger id="plan-cur" className="h-10"><SelectValue /></SelectTrigger>
              <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <p className="rounded-md bg-neutral-surface px-3 py-2 text-xs text-neutral-text">{t("Subscription billing is not built yet. The monthly fee is recorded but not charged.")}</p>
          <label className="flex items-center gap-2 text-sm"><Switch checked={active} onCheckedChange={setActive} aria-label={t("Active")} /> {t("Active (inactive plans are ignored when computing fees)")}</label>
        </div>
        <ErrorBanner message={error} />
    </Sheet>
  )
}

/** Searches a merchant, shows its current plan, and assigns one with PATCH merchants/{id}. */
function AssignPlan({ plans, onNotice, onError }: { plans: PlanRow[]; onNotice: (m: string) => void; onError: (m: string | null) => void }) {
  const [merchant, setMerchant] = useState<MerchantHit | null>(null)
  const [planId, setPlanId] = useState("none")
  const [current, setCurrent] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!merchant) { setCurrent(null); setPlanId("none"); return }
    let stale = false
    fapi<{ merchant: { fee_plan_id?: string | null } }>(`/api/admin/merchants/${merchant.id}`).then((r) => {
      if (stale || !r.ok) return
      const cur = r.data.merchant.fee_plan_id || null
      setCurrent(cur); setPlanId(cur || "none")
    })
    return () => { stale = true }
  }, [merchant])

  const assign = async () => {
    if (!merchant) return
    setBusy(true); onError(null)
    const res = await fapi(`/api/admin/merchants/${merchant.id}`, jsonBody("PATCH", { fee_plan_id: planId === "none" ? null : planId }))
    setBusy(false)
    if (!res.ok) { onError(res.error); return }
    // fee_plan waits for a second person when that setting is on
    if (isPendingApproval(res.data)) { onNotice(t(PENDING_TEXT)); return }
    setCurrent(planId === "none" ? null : planId)
    onNotice(planId === "none" ? t("{name} no longer has a plan.", { name: merchant.display_name }) : t("Plan assigned to {name}.", { name: merchant.display_name }))
  }

  const currentName = current ? plans.find((p) => p.id === current)?.name || t("Unknown plan") : t("No plan")
  return (
    <Card>
      <CardHeader><CardTitle className="text-base font-semibold">{t("Assign plan to merchant")}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <MerchantSearch value={merchant} onChange={setMerchant} />
        {merchant && (
          <>
            <p className="text-sm text-muted-foreground">{t("Current plan:")} <span className="text-foreground">{currentName}</span></p>
            <div className="flex flex-wrap gap-2">
              <Select value={planId} onValueChange={setPlanId}>
                <SelectTrigger className="h-10 w-full sm:w-64" aria-label={t("Plan")}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("No plan")}</SelectItem>
                  {plans.filter((p) => p.active || p.id === current).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button variant="outline" className="h-10" disabled={busy || planId === (current || "none")} onClick={assign}>{busy ? t("Saving...") : t("Assign")}</Button>
            </div>
            <p className="text-xs text-muted-foreground">{t("Applies to orders accepted from now on.")}</p>
          </>
        )}
      </CardContent>
    </Card>
  )
}

export function PlansTab({ plans, onChanged, onError, onNotice }: { plans: PlanRow[]; onChanged: () => void; onError: (m: string | null) => void; onNotice: (m: string) => void }) {
  const [editing, setEditing] = useState<PlanRow | null>(null)
  const [open, setOpen] = useState(false)
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">{t("Fee plans bundle a commission percent. Assign one to a merchant below. Plans rank below a merchant-specific rule and above category, service line and platform rules.")}</p>
        <Button className="h-10 bg-primary text-primary-foreground" onClick={() => { setEditing(null); setOpen(true) }}><Plus className="mr-1 h-4 w-4" aria-hidden />{t("New plan")}</Button>
      </div>
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Name##plan")}</TableHead>
              <TableHead className="text-right">{t("Commission")}</TableHead>
              <TableHead className="text-right">{t("Monthly fee")}</TableHead>
              <TableHead>{t("Subscription billing")}</TableHead>
              <TableHead>{t("Status")}</TableHead>
              <TableHead className="text-right">{t("Actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.length === 0 && <TableRow className="hover:bg-transparent"><TableCell colSpan={6} className="p-0"><EmptyState icon={Layers} title={t("No plans yet")} hint={t("Create a plan to give a group of merchants the same commission.")} /></TableCell></TableRow>}
            {plans.map((p) => (
              <RecordRow key={p.id} className={p.active ? undefined : "opacity-60"} onOpen={() => { setEditing(p); setOpen(true) }}>
                <TableCell className="font-medium" title={p.name}>{p.name}</TableCell>
                <TableCell className="text-right tabular-nums">{p.commission_percent !== null ? `${Number(p.commission_percent)}%` : "-"}</TableCell>
                <TableCell className="text-right tabular-nums">{Number(p.monthly_fee) > 0 ? formatMoney(p.monthly_fee, p.currency) : "-"}</TableCell>
                <TableCell><Pill className="whitespace-nowrap bg-neutral-surface text-neutral-text">{t("Not billed yet")}</Pill></TableCell>
                <TableCell>{p.active ? <Pill className="bg-success-surface text-success-text">{t("Active")}</Pill> : <Pill className="bg-neutral-surface text-neutral-text">{t("Inactive")}</Pill>}</TableCell>
                <TableCell className="text-right"><Button variant="ghost" size="icon" className="size-10" aria-label={t("Edit plan: {name}", { name: p.name })} onClick={() => { setEditing(p); setOpen(true) }}><Pencil className="h-4 w-4" aria-hidden /></Button></TableCell>
              </RecordRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <div className="max-w-xl"><AssignPlan plans={plans} onNotice={onNotice} onError={onError} /></div>
      <PlanDialog open={open} plan={editing} onOpenChange={setOpen} onSaved={(m) => { onNotice(m); onChanged() }} />
    </div>
  )
}
