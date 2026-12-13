"use client"
import * as React from "react"
import { AlertCircle, Trash2 } from "@ciuna/ui-web"
import { Banner, Button, ConfirmDialog, Field, Input, Select, Sheet, SidePanel, Switch, Textarea, useToast } from "@ciuna/ui-web"
import { ApiError } from "@/lib/api"
import { invalidate } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { useMedia } from "@/hooks/use-media"
import { HoursEditor } from "./hours-editor"
import { bodyOf, createPickupPoint, deletePickupPoint, draftOf, errorField, newDraft, POINTS_KEY, previewSlots, updatePickupPoint, validateDraft, type PickupPoint, type PointDraft, type PointField } from "./shared"

/** Sheet on phones, side panel on desktop. `point` null creates one. `tz` is the zone the hours are read in (the point's, or the store's for a new point). */
export function PickupPointEditor({ open, point, tz, onClose }: { open: boolean; point: PickupPoint | null; tz: string; onClose: () => void }) {
  const { t, locale } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const wide = useMedia("(min-width: 1024px)")
  const [draft, setDraft] = React.useState<PointDraft>(newDraft)
  const [saved, setSaved] = React.useState<string>("")
  const [touched, setTouched] = React.useState<Set<PointField>>(new Set())
  const [attempted, setAttempted] = React.useState(false)
  const [serverErr, setServerErr] = React.useState<Partial<Record<PointField, string>>>({})
  const [banner, setBanner] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [confirm, setConfirm] = React.useState<"discard" | "delete" | null>(null)
  const [now, setNow] = React.useState(() => Date.now())

  // Re-seed whenever the editor opens, never while it is open (background refreshes must not overwrite typing).
  React.useEffect(() => {
    if (!open) return
    const d = point ? draftOf(point) : newDraft()
    setDraft(d); setSaved(JSON.stringify(d)); setTouched(new Set()); setAttempted(false); setServerErr({}); setBanner(null); setConfirm(null); setNow(Date.now())
  }, [open, point])

  const dirty = JSON.stringify(draft) !== saved
  const set = (patch: Partial<PointDraft>, field?: PointField) => {
    setDraft((d) => ({ ...d, ...patch }))
    if (field) { setTouched((s) => new Set(s).add(field)); setServerErr((e) => { const { [field]: _, ...rest } = e; return rest }) }
  }
  const local = validateDraft(draft)
  const errors = { ...serverErr, ...local }
  const count = Object.keys(local).length
  const shown = (f: PointField) => (attempted || touched.has(f) ? errors[f] : undefined)
  const msg = (f: PointField) => { const c = shown(f); return c ? errText(c) : null }
  const preview = React.useMemo(() => previewSlots(draft, tz, now), [draft, tz, now])
  const dayWord = (off: number) => off === 0 ? t("orders.day.today") : off === 1 ? t("orders.day.tomorrow") : new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", timeZone: tz }).format(now + off * 86_400_000)
  const nowText = new Intl.DateTimeFormat(locale, { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(now)

  const requestClose = () => { if (dirty && !busy) setConfirm("discard"); else onClose() }

  async function save() {
    setAttempted(true); setBanner(null)
    if (count > 0) return
    setBusy(true)
    try {
      const body = bodyOf(draft)
      if (point) await updatePickupPoint(point.id, body); else await createPickupPoint(body)
      invalidate(POINTS_KEY)
      toast.show(t("pickup.toast.saved"))
      onClose()
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "UNAVAILABLE"
      const f = errorField[code]
      if (f) setServerErr((s) => ({ ...s, [f]: code })); else setBanner(errText(code))
    } finally {
      setBusy(false)
    }
  }
  async function remove() {
    if (!point) return
    setBusy(true)
    try {
      const r = await deletePickupPoint(point.id)
      invalidate(POINTS_KEY)
      toast.show(r.deactivated ? t("pickup.toast.deactivated", { name: point.name }) : t("pickup.toast.deleted"))
      onClose()
    } catch (e) { setConfirm(null); setBanner(errText(e instanceof ApiError ? e.code : undefined)) } finally { setBusy(false) }
  }

  const title = t(point ? "pickup.editor.edit" : "pickup.editor.new")
  const footer = (
    <>
      <Button type="button" variant="secondary" size="lg" onClick={requestClose} disabled={busy}>{t("action.cancel")}</Button>
      <Button type="button" size="lg" busy={busy} disabled={attempted && count > 0} onClick={save}>{attempted && count > 0 ? t(count === 1 ? "pickup.fix.one" : "pickup.fix.other", { n: count }) : t("pickup.save")}</Button>
    </>
  )
  const err = (f: PointField) => msg(f)
  const body = (
    <div className="space-y-4">
      {banner ? <Banner tone="destructive" title={banner} /> : null}
      <Field label={t("pickup.field.name")} required error={err("name")}><Input className="h-12 md:h-11" value={draft.name} maxLength={80} onChange={(e) => set({ name: e.target.value }, "name")} /></Field>
      <Field label={t("pickup.field.address")} required error={err("address")}><Input className="h-12 md:h-11" value={draft.address} maxLength={300} onChange={(e) => set({ address: e.target.value }, "address")} /></Field>
      <Field label={t("pickup.field.note")} hint={t("pickup.field.noteHint")}><Textarea rows={3} value={draft.note} maxLength={500} onChange={(e) => set({ note: e.target.value })} /></Field>

      <section aria-labelledby="pp-hours" className="space-y-2">
        <h3 id="pp-hours" className="text-sm font-semibold text-ink">{t("pickup.hours.title")}</h3>
        <p className="text-sm text-muted">{t("pickup.hours.hint", { tz })}</p>
        <HoursEditor value={draft.sched} onChange={(sched) => set({ sched }, "hours")} />
        {err("hours") ? <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive-text"><AlertCircle className="size-4 shrink-0" aria-hidden />{err("hours")}</p> : null}
      </section>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-ink">{t("pickup.field.slot")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {([15, 30, 60] as const).map((m) => (
            <label key={m} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border text-[15px] font-semibold has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 ${draft.slotMinutes === m ? "border-primary-border bg-primary-tint text-primary-text" : "border-input-edge bg-white text-ink"}`}>
              <input type="radio" name="slot-minutes" className="sr-only" checked={draft.slotMinutes === m} onChange={() => set({ slotMinutes: m }, "slot")} />
              {t("pickup.slot.option", { m })}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("pickup.field.prep")} hint={t("pickup.field.prepHint")} error={err("prep")}><Input className="h-12 md:h-11" inputMode="numeric" value={draft.prep} onChange={(e) => set({ prep: e.target.value }, "prep")} /></Field>
        <Field label={t("pickup.field.days")} hint={t("pickup.field.daysHint")} error={err("days")}>
          <Select className="h-12 md:h-11" value={draft.days} onChange={(e) => set({ days: e.target.value }, "days")}>
            {Array.from({ length: 14 }, (_, i) => <option key={i} value={String(i + 1)}>{t("pickup.days.option", { n: i + 1 })}</option>)}
          </Select>
        </Field>
      </div>
      <Field label={t("pickup.field.capacity")} hint={t("pickup.field.capacityHint")} error={err("capacity")}><Input className="h-12 md:h-11" inputMode="numeric" value={draft.capacity} onChange={(e) => set({ capacity: e.target.value }, "capacity")} /></Field>

      <div role="status" className="rounded-2xl bg-neutral-surface p-4">
        <p className="text-sm font-semibold text-ink">{t("pickup.preview.label")}</p>
        {preview ? (
          <>
            <p className="mt-1 text-[15px] text-ink">{dayWord(preview.dayOffset)} {preview.times.slice(0, 3).join(", ")}{preview.times.length > 3 ? ` ${t("pickup.preview.more", { n: preview.times.length - 3 })}` : ""}</p>
            <p className="mt-1 text-sm text-muted">{t("pickup.preview.foot", { now: nowText, tz, prep: Number(draft.prep) || 0 })}</p>
          </>
        ) : (
          <>
            <p className="mt-1 text-[15px] text-ink">{t("pickup.preview.empty")}</p>
            <p className="mt-1 text-sm text-muted">{t("pickup.preview.emptyBody")}</p>
          </>
        )}
      </div>

      <label className="flex items-start gap-3">
        <Switch checked={draft.active} onCheckedChange={(v) => set({ active: v })} label={t("catalog.fulfilment.active")} />
        <span><span className="block text-[15px] font-semibold text-ink">{t("catalog.fulfilment.active")}</span><span className="block text-sm text-muted">{t("pickup.active.hint")}</span></span>
      </label>
      {point ? <Button type="button" variant="ghost" className="min-h-12 text-destructive-text" onClick={() => setConfirm("delete")}><Trash2 />{t("pickup.delete")}</Button> : null}

      <ConfirmDialog open={confirm === "discard"} onOpenChange={(o) => !o && setConfirm(null)} title={t("pickup.discard.title")} description={t("pickup.discard.body")} confirmLabel={t("pickup.discard.confirm")} cancelLabel={t("pickup.discard.keep")} onConfirm={() => { setConfirm(null); onClose() }} />
      <ConfirmDialog open={confirm === "delete"} onOpenChange={(o) => !o && setConfirm(null)} title={t("pickup.delete.title", { name: point?.name ?? "" })} description={`${t("pickup.delete.body")}${point?.openOrders ? ` ${t("pickup.openOrders", { count: String(point.openOrders) })}` : ""}`} confirmLabel={t("pickup.delete.confirm")} cancelLabel={t("pickup.delete.keep")} destructive busy={busy} onConfirm={remove} />
    </div>
  )
  return wide
    ? <SidePanel open={open} onOpenChange={(o) => !o && requestClose()} title={title} footer={footer} className="sm:max-w-[470px]">{body}</SidePanel>
    : <Sheet open={open} onOpenChange={(o) => !o && requestClose()} title={title} footer={footer}>{body}</Sheet>
}
