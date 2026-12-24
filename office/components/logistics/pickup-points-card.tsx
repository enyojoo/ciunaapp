"use client"

import { t } from "@/lib/i18n"
import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { DecisionDialog } from "@/components/merchants/decision-dialog"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { ErrorBanner, NoticeBanner } from "@/components/finance/finance-ui"
import { zoneLabel } from "./logistics-lib"

type Range = { open: string; close: string }
type Schedule = Record<string, Range[]>
interface Point {
  id: string; name: string; address: string; note: string | null; hoursText: string | null; schedule: Schedule; timeZone: string
  slotMinutes: number; prepMinutes: number; daysAhead: number; capacity: number; active: boolean; sort: number; slotsEnabled: boolean
}
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
const DAY_NAME: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" }

/** One line of weekly hours, for the table: "Mon-Fri 10:00-21:00" style, grouped by identical days. */
function hoursLine(p: Point): string {
  const parts: string[] = []
  for (const d of DAYS) {
    const r = p.schedule?.[d]
    if (r?.length) parts.push(`${t(DAY_NAME[d])} ${r.map((x) => `${x.open}-${x.close}`).join(", ")}`)
  }
  return parts.length ? parts.join(" · ") : p.hoursText || t("No hours set (customers see \"Ask the seller\")")
}

type Action = { kind: "edit"; point: Point | null } | { kind: "off"; point: Point } | { kind: "requests"; enabled: boolean } | null

/** Merchant detail: pickup points table, the Office override panel and the delivery requests switch. Every write needs a reason. */
export function PickupPointsCard({ merchantId, canManage }: { merchantId: string; canManage: boolean }) {
  const [points, setPoints] = useState<Point[] | null>(null)
  const [requests, setRequests] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [action, setAction] = useState<Action>(null)
  const [busy, setBusy] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await api<{ points?: Point[]; deliveryRequests?: boolean }>(`/api/admin/merchants/${merchantId}/pickup-points`)
    if (res.ok) { setPoints(res.data.points || []); setRequests(res.data.deliveryRequests === true); setError(null) } else { setError(res.error); setPoints([]) }
  }, [merchantId])
  useEffect(() => { void load() }, [load])

  const close = () => { setAction(null); setDialogError(null) }
  const run = async (path: string, init: RequestInit, success: string) => {
    setBusy(true); setDialogError(null); setNotice(null)
    const res = await api(path, init)
    setBusy(false)
    if (!res.ok) { setDialogError(res.error); return false }
    setNotice(success)
    close()
    await load()
    return true
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{t("Pickup and delivery")}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {notice && <NoticeBanner message={notice} />}
        {error && <ErrorBanner message={error} />}
        <div className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
          <div>
            <p className="font-medium">{t("Delivery requests")}</p>
            <p className="text-muted-foreground">
              {requests ? t("On: customers can give an address and the seller arranges a carrier.") : t("Off: the option is hidden at checkout for this store. Open orders keep going.")}
            </p>
          </div>
          <Switch checked={requests} disabled={!canManage || points === null} aria-label={t("Delivery requests")} onCheckedChange={(v) => { setDialogError(null); setAction({ kind: "requests", enabled: v }) }} />
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">{t("Pickup points")}</p>
          {canManage && <Button size="sm" variant="outline" onClick={() => { setDialogError(null); setAction({ kind: "edit", point: null }) }}>{t("Add point")}</Button>}
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Point")}</TableHead>
                <TableHead>{t("Hours")}</TableHead>
                <TableHead>{t("Slots")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                {canManage && <TableHead className="text-right">{t("Actions")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {points === null ? (
                <TableRow><TableCell colSpan={5} className="text-muted-foreground">{t("Loading...")}</TableCell></TableRow>
              ) : points.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">{t("No pickup points.")}</TableCell></TableRow>
              ) : points.map((p) => (
                <PointRow key={p.id} className={p.active ? "" : "opacity-60"} onOpen={canManage ? () => { setDialogError(null); setAction({ kind: "edit", point: p }) } : undefined}>
                  <TableCell><span className="font-medium">{p.name}</span><span className="block text-xs text-muted-foreground">{p.address}</span></TableCell>
                  <TableCell className="max-w-xs text-xs">{hoursLine(p)}<span className="block text-muted-foreground">{zoneLabel(p.timeZone)}</span></TableCell>
                  <TableCell className="text-xs tabular-nums">{p.slotsEnabled ? t("{minutes} min · {capacity} per slot", { minutes: p.slotMinutes, capacity: p.capacity }) : t("No slots")}</TableCell>
                  <TableCell><span className={`rounded-full px-2 py-0.5 text-xs ${p.active ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text"}`}>{p.active ? t("Live##point") : t("Paused##point")}</span></TableCell>
                  {canManage && (
                    <TableCell className="space-x-2 text-right">
                      <Button size="sm" variant="outline" onClick={() => { setDialogError(null); setAction({ kind: "edit", point: p }) }}>{t("Edit")}</Button>
                      {p.active && <Button size="sm" variant="ghost" onClick={() => { setDialogError(null); setAction({ kind: "off", point: p }) }}>{t("Switch off")}</Button>}
                    </TableCell>
                  )}
                </PointRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="text-xs text-muted-foreground">{t("Zone delivery is not edited here. It stays as the seller set it, in the zone tools.")}</p>
      </CardContent>

      {action?.kind === "edit" && (
        <PointPanel
          point={action.point}
          busy={busy}
          error={dialogError}
          onClose={close}
          onSave={(fields, reason) =>
            action.point
              ? run(`/api/admin/merchants/${merchantId}/pickup-points/${action.point.id}`, jsonBody("PATCH", { ...fields, reason }), t("Point saved as an Office override."))
              : run(`/api/admin/merchants/${merchantId}/pickup-points`, jsonBody("POST", { ...fields, reason }), t("Point added."))
          }
        />
      )}
      {action?.kind === "off" && (
        <DecisionDialog
          open
          onOpenChange={(o) => { if (!o) close() }}
          title={t("Switch off {name}", { name: action.point.name })}
          description={t("Customers can no longer choose this point. Orders already placed for it keep going. The reason is audited.")}
          confirmLabel={t("Switch off")}
          destructive
          minLength={3}
          templates={false}
          busy={busy}
          error={dialogError}
          onConfirm={(reason) => run(`/api/admin/merchants/${merchantId}/pickup-points/${action.point.id}`, jsonBody("DELETE", { reason }), t("Point switched off."))}
        />
      )}
      {action?.kind === "requests" && (
        <DecisionDialog
          open
          onOpenChange={(o) => { if (!o) close() }}
          title={action.enabled ? t("Turn delivery requests on") : t("Turn delivery requests off")}
          description={action.enabled
            ? t("Customers of this store can choose Delivery request at checkout. The reason is audited.")
            : t("The option is hidden at checkout for this store only. Open delivery requests continue; pickup and zone delivery are unaffected. The reason is audited.")}
          confirmLabel={action.enabled ? t("Turn on") : t("Turn off")}
          destructive={!action.enabled}
          minLength={3}
          templates={false}
          busy={busy}
          error={dialogError}
          onConfirm={(reason) => run(`/api/admin/merchants/${merchantId}/delivery-requests`, jsonBody("PATCH", { enabled: action.enabled, reason }), action.enabled ? t("Delivery requests are on.") : t("Delivery requests are off."))}
        />
      )}
    </Card>
  )
}

/** A clickable row for those who may override a point; a plain row for everyone else. */
function PointRow({ onOpen, ...props }: React.HTMLAttributes<HTMLTableRowElement> & { onOpen?: () => void }) {
  return onOpen ? <RecordRow {...props} onOpen={onOpen} /> : <TableRow {...props} />
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Side panel for adding or overriding a point. Only changed fields are sent. */
function PointPanel({ point, busy, error, onClose, onSave }: { point: Point | null; busy: boolean; error: string | null; onClose: () => void; onSave: (fields: Record<string, unknown>, reason: string) => void }) {
  const [f, setF] = useState({
    name: point?.name ?? "", address: point?.address ?? "", note: point?.note ?? "", hoursText: point?.hoursText ?? "",
    timeZone: point?.timeZone ?? "Europe/Moscow", slotMinutes: point?.slotMinutes ?? 30, prepMinutes: point?.prepMinutes ?? 30,
    daysAhead: point?.daysAhead ?? 3, capacity: point?.capacity ?? 2, active: point?.active ?? true,
  })
  const [schedule, setSchedule] = useState<Schedule>(() => JSON.parse(JSON.stringify(point?.schedule ?? {})))
  const [reason, setReason] = useState("")
  const valid = reason.trim().length >= 3 && (!!point || (f.name.trim() && f.address.trim().length >= 3))

  const save = () => {
    const fields: Record<string, unknown> = {}
    const orig: Record<string, unknown> = point ? { name: point.name, address: point.address, note: point.note ?? "", hoursText: point.hoursText ?? "", timeZone: point.timeZone, slotMinutes: point.slotMinutes, prepMinutes: point.prepMinutes, daysAhead: point.daysAhead, capacity: point.capacity, active: point.active } : {}
    for (const [k, v] of Object.entries(f)) if (!point || !same(v, orig[k])) fields[k] = typeof v === "string" ? v.trim() : v
    const clean: Schedule = {}
    for (const d of DAYS) if (schedule[d]?.length) clean[d] = schedule[d]
    if (!point || !same(clean, point.schedule ?? {})) fields.schedule = clean
    onSave(fields, reason.trim())
  }
  const setRange = (d: string, i: number, key: keyof Range, v: string) =>
    setSchedule((s) => ({ ...s, [d]: s[d].map((r, j) => (j === i ? { ...r, [key]: v } : r)) }))
  const num = (k: "slotMinutes" | "prepMinutes" | "daysAhead" | "capacity") => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: Number(e.target.value) }))
  const sample = (() => {
    const first = DAYS.map((d) => schedule[d]?.[0]).find(Boolean)
    if (!first) return t("No weekly hours: customers see \"Ask the seller\" and no slot step.")
    const [h, m] = first.open.split(":").map(Number)
    const times = [0, 1, 2].map((i) => { const t = h * 60 + m + i * f.slotMinutes; return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}` })
    return t("Customers will see: {times}... ({zone})", { times: times.join(", "), zone: zoneLabel(f.timeZone) })
  })()

  return (
    <Sheet
      open
      onOpenChange={(o) => { if (!o) onClose() }}
      onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && valid && !busy) save() }}
      title={<>{point ? t("Edit {name}", { name: point.name }) : t("Add pickup point")} <span className="ml-1 rounded-full bg-warning-surface px-2 py-0.5 text-xs font-normal text-warning-text">{t("Office override")}</span></>}
      description={t("This overrides what the seller set. The seller will see your change. It is audited with the values before and after.")}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>{t("Cancel")}</Button>
          <Button className="bg-primary text-primary-foreground" disabled={!valid || busy} onClick={save}>{busy ? t("Saving...") : point ? t("Save override") : t("Add point")}</Button>
        </>
      }
    >
        <div className="space-y-3 text-sm">
          <div><Label htmlFor="pp-name">{t("Name##title")}</Label><Input id="pp-name" value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><Label htmlFor="pp-address">{t("Address")}</Label><Input id="pp-address" value={f.address} maxLength={300} onChange={(e) => setF({ ...f, address: e.target.value })} /></div>
          <div><Label htmlFor="pp-note">{t("Note for customers")}</Label><Input id="pp-note" value={f.note} maxLength={500} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
          <div><Label htmlFor="pp-hours">{t("Hours text (shown when no weekly hours)")}</Label><Input id="pp-hours" value={f.hoursText} maxLength={200} onChange={(e) => setF({ ...f, hoursText: e.target.value })} /></div>
          <div><Label htmlFor="pp-tz">{t("Time zone")}</Label><Input id="pp-tz" value={f.timeZone} onChange={(e) => setF({ ...f, timeZone: e.target.value })} /></div>
          <fieldset className="space-y-1">
            <legend className="font-medium">{t("Weekly hours ({zone})", { zone: zoneLabel(f.timeZone) })}</legend>
            {DAYS.map((d) => (
              <div key={d} className="flex flex-wrap items-center gap-2">
                <span className="w-10 text-muted-foreground">{t(DAY_NAME[d])}</span>
                {(schedule[d] || []).length === 0 && <span className="text-xs text-muted-foreground">{t("Closed##day")}</span>}
                {(schedule[d] || []).map((r, i) => (
                  <span key={i} className="flex items-center gap-1">
                    <Input type="time" className="h-8 w-28" aria-label={t("{day} opens", { day: t(DAY_NAME[d]) })} value={r.open} onChange={(e) => setRange(d, i, "open", e.target.value)} />
                    <span>{t("to##range")}</span>
                    <Input type="time" className="h-8 w-28" aria-label={t("{day} closes", { day: t(DAY_NAME[d]) })} value={r.close} onChange={(e) => setRange(d, i, "close", e.target.value)} />
                    <Button type="button" size="sm" variant="ghost" aria-label={t("Remove {day} range", { day: t(DAY_NAME[d]) })} onClick={() => setSchedule((s) => ({ ...s, [d]: s[d].filter((_, j) => j !== i) }))}>x</Button>
                  </span>
                ))}
                {(schedule[d] || []).length < 3 && <Button type="button" size="sm" variant="ghost" onClick={() => setSchedule((s) => ({ ...s, [d]: [...(s[d] || []), { open: "10:00", close: "20:00" }] }))}>{t("Add hours")}</Button>}
              </div>
            ))}
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pp-slot">{t("Slot length")}</Label>
              <select id="pp-slot" className="h-10 w-full rounded-md border bg-background px-2" value={f.slotMinutes} onChange={num("slotMinutes")}>
                {[15, 30, 60].map((m) => <option key={m} value={m}>{t("{m} min", { m })}</option>)}
              </select>
            </div>
            <div><Label htmlFor="pp-prep">{t("Prep time (min)")}</Label><Input id="pp-prep" type="number" min={0} max={1440} value={f.prepMinutes} onChange={num("prepMinutes")} /></div>
            <div><Label htmlFor="pp-days">{t("Days ahead")}</Label><Input id="pp-days" type="number" min={1} max={14} value={f.daysAhead} onChange={num("daysAhead")} /></div>
            <div><Label htmlFor="pp-cap">{t("Per slot")}</Label><Input id="pp-cap" type="number" min={1} max={50} value={f.capacity} onChange={num("capacity")} /></div>
          </div>
          <label className="flex items-center gap-2"><Switch checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} aria-label={t("Active##point")} />{t("Active##point")}</label>
          <p className="text-xs text-muted-foreground">{sample}</p>
          <div>
            <Label htmlFor="pp-reason">{t("Reason (required, saved in the audit log)")}</Label>
            <Textarea id="pp-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive-text" role="alert">{error}</p>}
        </div>
    </Sheet>
  )
}
