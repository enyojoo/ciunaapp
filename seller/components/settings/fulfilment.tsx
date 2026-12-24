"use client"
import * as React from "react"
import Link from "next/link"
import { Check, ChevronDown, Circle, HelpCircle, Plus, Trash2 } from "@ciuna/ui-web"
import { Banner, Button, Card, CardBody, CardHeader, Chip, Field, Input,  Select, Skeleton, Switch, Textarea, useToast } from "@ciuna/ui-web"
import { BackButton, Group, Row, StickyBar } from "@/components/flow/parts"
import { HoursEditor } from "@/components/fulfillment/hours-editor"
import { hoursSummary } from "@/components/fulfillment/shared"
import { RU_CITIES } from "@ciuna/shared"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { CURRENCIES } from "@/components/catalog/csv"
import { num, type FulfillmentData } from "@/components/catalog/shared"
import { CityChips } from "@/components/profile/city-chips"
import { PickupPointsSection } from "@/components/fulfillment/pickup-points-section"
import { CarrierGuideSheet } from "@/components/orders/carrier-guide"
import { useGuideText } from "@/lib/carrier-guides"
import type { PickupPoint } from "@/components/fulfillment/shared"
import { SectionHeader } from "@/components/settings/section-header"

interface Zone { city: string; district: string; fee: string; currency: string; active: boolean; eta: string }
const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const
type DayKey = (typeof DAY_KEYS)[number]
type Range = { open: string; close: string }
type Sched = Record<DayKey, Range[]>
const emptySched = (): Sched => ({ mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] })
const zoneList = (): string[] => {
  const all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone")
  return all && all.length ? all : ["UTC", "Europe/Moscow", "Africa/Lagos", "Asia/Shanghai", "America/Sao_Paulo"]
}
const ctl = "h-12 md:h-11"

export function FulfilmentSection() {
  const { t, locale } = useT()
  const guideT = useGuideText()
  const errText = useErrorText()
  const toast = useToast()
  const { merchant, refresh } = useSeller()
  const q = useQuery<FulfillmentData>("fulfillment", () => api<FulfillmentData>("/api/merchant/fulfillment"))
  const currency = merchant?.default_currency ?? "USD"

  const [loaded, setLoaded] = React.useState(false)
  const [cities, setCities] = React.useState<string[]>(merchant?.service_cities ?? [])
  const [citiesError, setCitiesError] = React.useState<string | null>(null)
  const citiesSeeded = React.useRef(false)
  React.useEffect(() => {
    if (merchant && !citiesSeeded.current) { citiesSeeded.current = true; setCities(merchant.service_cities ?? []) }
  }, [merchant])
  async function saveCities(next: string[]) {
    const prev = cities
    setCities(next); setCitiesError(null)
    try {
      await api("/api/merchant/profile", { method: "PATCH", json: { service_cities: next } })
      toast.show(t("serve.saved"))
      await refresh()
    } catch (err) {
      setCities(prev)
      setCitiesError(errText(err instanceof ApiError ? err.code : undefined))
    }
  }
  const [notes, setNotes] = React.useState("")
  const [zones, setZones] = React.useState<Zone[]>([])
  const [sched, setSched] = React.useState<Sched>(emptySched)
  const [timeZone, setTimeZone] = React.useState("UTC")
  const [paused, setPaused] = React.useState(false)
  const [deliveryRequests, setDeliveryRequests] = React.useState(false)
  const [points, setPoints] = React.useState<PickupPoint[] | null>(null)
  const [guide, setGuide] = React.useState(false)
  const [ownOpen, setOwnOpen] = React.useState(false)
  const [hoursOpen, setHoursOpen] = React.useState(false)
  const [minAmount, setMinAmount] = React.useState("")
  const [minCurrency, setMinCurrency] = React.useState("")
  const zoneNames = React.useMemo(() => { const l = zoneList(); return l.includes(timeZone) ? l : [timeZone, ...l] }, [timeZone])
  const dayName = (i: number) => new Date(2026, 9, 19 + i).toLocaleDateString(locale, { weekday: "long" })
  const [dirty, setDirty] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Record<number, string>>({})

  // Seed once from the first data we get; later background refreshes never overwrite edits.
  React.useEffect(() => {
    if (!q.data || loaded) return
    setDeliveryRequests(q.data.deliveryRequests === true)
    setNotes(q.data.notes ?? "")
    const seededSched = { ...emptySched(), ...Object.fromEntries(Object.entries(q.data.hours ?? {}).map(([d, r]) => [d, (r ?? []).map((x) => ({ open: x.open, close: x.close }))])) } as Sched
    setSched(seededSched)
    setHoursOpen(!DAY_KEYS.some((d) => seededSched[d].length))
    setTimeZone(q.data.timeZone || "UTC")
    setPaused(q.data.paused === true)
    setMinAmount(q.data.minOrder ? String(q.data.minOrder.amount) : "")
    setMinCurrency(q.data.minOrder?.currency || currency)
    setZones(q.data.zones.filter((z) => z.active).map((z) => ({ city: z.city, district: z.district, fee: String(Number(z.fee)), currency: z.currency, active: true, eta: z.eta_minutes != null ? String(z.eta_minutes) : "" })).concat(q.data.zones.filter((z) => !z.active).map((z) => ({ city: z.city, district: z.district, fee: String(Number(z.fee)), currency: z.currency, active: false, eta: z.eta_minutes != null ? String(z.eta_minutes) : "" }))))
    setLoaded(true)
  }, [q.data, loaded, currency])

  React.useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = "" }
    window.addEventListener("beforeunload", h)
    return () => window.removeEventListener("beforeunload", h)
  }, [dirty])

  const hasPickup = (points ?? []).some((p) => p.active)
  const hasZone = zones.some((z) => z.active && z.city.trim() && z.district.trim())
  // Own delivery zones and a delivery minimum are a later phase. Stores that already have them keep the controls,
  // so nothing that affects their checkout is left without a way to change it.
  const usesZones = (q.data?.zones.length ?? 0) > 0
  const usesMinimum = q.data?.minOrder != null
  const touch = () => setDirty(true)
  const upd = (i: number, patch: Partial<Zone>) => { setZones((z) => z.map((x, j) => (j === i ? { ...x, ...patch } : x))); touch() }
  const key = (z: Zone) => `${z.city.trim().toLowerCase()}|${z.district.trim().toLowerCase()}`

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const errs: Record<number, string> = {}
    const seen = new Set<string>()
    zones.forEach((z, i) => {
      if (!z.city.trim() || !z.district.trim()) errs[i] = t("errors.ZONE_INVALID")
      else if (!(num(z.fee) >= 0)) errs[i] = t("errors.ZONE_FEE_INVALID")
      else if (z.eta.trim() && !(Number.isInteger(num(z.eta)) && num(z.eta) >= 1 && num(z.eta) <= 1440)) errs[i] = t("errors.ZONE_ETA_INVALID")
      else if (seen.has(key(z))) errs[i] = t("errors.ZONE_DUPLICATE")
      seen.add(key(z))
    })
    setFieldErrors(errs)
    if (Object.keys(errs).length) { setOwnOpen(true); return }
    setBusy(true)
    try {
      if (timeZone !== (q.data?.timeZone || "UTC")) await api("/api/merchant/profile", { method: "PATCH", json: { time_zone: timeZone } })
      await api("/api/merchant/fulfillment", {
        method: "PUT",
        json: {
          // No `pickup` key: pickup points are saved on their own, and sending it would overwrite the old single address.
          deliveryRequests,
          notes: notes.trim(),
          paused,
          hours: Object.fromEntries(DAY_KEYS.filter((d) => sched[d].length).map((d) => [d, sched[d]])),
          minOrder: minAmount.trim() ? { amount: num(minAmount), currency: minCurrency || currency } : null,
          zones: zones.map((z) => ({ city: z.city.trim(), district: z.district.trim(), fee: num(z.fee), currency: z.currency, active: z.active, etaMinutes: z.eta.trim() ? num(z.eta) : null })),
        },
      })
      invalidate("fulfillment")
      setDirty(false)
      toast.show(t("catalog.toast.fulfilmentSaved"))
    } catch (err) {
      setError(errText(err instanceof ApiError ? err.code : undefined))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="w-full max-w-3xl">
      <SectionHeader
        back={<BackButton href="/catalog" label={t("catalog.back")} />}
        title={t("catalog.fulfilment.title")}
        description={t("catalog.fulfilment.intro")}
      />
      {q.error && !q.data ? (
        <Banner tone="destructive" title={errText(q.error.code)} action={<Button size="sm" variant="secondary" onClick={() => void q.reload()}>{t("action.retry")}</Button>} />
      ) : !loaded ? (
        <div className="space-y-4"><Skeleton className="h-52" /><Skeleton className="h-64" /></div>
      ) : (
        <form onSubmit={save} className="flex flex-col gap-3.5" noValidate>
          <CarrierGuideSheet open={guide} onOpenChange={setGuide} />
          {error ? <Banner tone="destructive" title={error} /> : null}
          {points && !hasPickup ? <Banner tone="warning" title={t("pickup.missing")} /> : null}
          {deliveryRequests && !merchant?.contact_phone ? <Banner tone="warning" title={t("dr.phoneMissing.title")} action={<Link href="/settings?tab=business&section=profile" className="text-sm font-semibold underline underline-offset-4">{t("dr.phoneMissing.action")}</Link>}>{t("dr.phoneMissing.body")}</Banner> : null}
          <section>
            <h2 className="px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2">{t("serve.title")}</h2>
            <div className="flex flex-col gap-3 rounded-[20px] bg-white p-4">
              <CityChips value={cities} onChange={(n) => void saveCities(n)} label={t("serve.title")} />
              {citiesError ? <p role="alert" className="text-[13px] font-medium leading-[18px] text-destructive-text">{citiesError}</p> : null}
            </div>
            <p className="px-4 pt-2 text-[13px] leading-[18px] text-ink-2">{t("serve.footer", { cities: cities.length ? cities.join(", ") : t("serve.footer.none") })}</p>
          </section>
          <Group title={t("fulfil.hours.title", { tz: timeZone })}>
            <Row icon="bolt" title={t("fulfil.accepting")} meta={paused ? t("catalog.fulfilment.pausedOn") : undefined} trail={<Switch checked={!paused} onCheckedChange={(v) => { setPaused(!v); touch() }} label={t("fulfil.accepting")} />} />
            <Row icon="clock" title={t("catalog.fulfilment.schedule")} meta={hoursSummary(sched, locale) ?? t("fulfil.hours.none")} chevron onClick={() => setHoursOpen((v) => !v)} />
          </Group>
          {hoursOpen ? (
            <div className="space-y-3">
              <Field label={t("catalog.fulfilment.timeZone")}>
                <Select value={timeZone} onChange={(e) => { setTimeZone(e.target.value); touch() }}>
                  {zoneNames.map((z) => <option key={z} value={z}>{z}</option>)}
                </Select>
              </Field>
              <HoursEditor value={sched} onChange={(next) => { setSched(next); touch() }} />
              <p className="px-4 text-[13px] leading-[18px] text-ink-2">{t("catalog.fulfilment.scheduleHint")}</p>
            </div>
          ) : null}

          <PickupPointsSection storeTimeZone={timeZone} onPoints={setPoints} />

          <Group title={t("dr.title")} footer={t("dr.payer")}>
            <Row icon="truck" title={t(deliveryRequests ? "dr.on" : "dr.off")} trail={<Switch checked={deliveryRequests} disabled={!deliveryRequests && !merchant?.contact_phone} onCheckedChange={(v) => { setDeliveryRequests(v); touch() }} label={t("dr.title")} />} />
          </Group>
          {!deliveryRequests && !merchant?.contact_phone ? <p className="px-4 text-[13px] leading-[18px] text-ink-2">{t("dr.phoneNeeded")}</p> : null}
          <Card>
            <CardBody className="space-y-4">
              <p className="text-sm text-muted">{t("dr.help")}</p>
              <Button type="button" variant="secondary" onClick={() => setGuide(true)}><HelpCircle />{guideT("guide.sheet.title")}</Button>
              <Field label={t("catalog.fulfilment.notes")}>
                <Textarea rows={3} value={notes} maxLength={1000} onChange={(e) => { setNotes(e.target.value); touch() }} />
              </Field>
            </CardBody>
          </Card>

          {usesMinimum ? (
          <Card>
            <CardHeader title={t("catalog.fulfilment.minOrder")} description={t("catalog.fulfilment.minOrderHint")} />
            <CardBody>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("catalog.fulfilment.minOrderAmount")}><Input className={ctl} inputMode="decimal" value={minAmount} onChange={(e) => { setMinAmount(e.target.value); touch() }} /></Field>
                <Field label={t("catalog.field.currency")}>
                  <Select className={ctl} value={minCurrency || currency} onChange={(e) => { setMinCurrency(e.target.value); touch() }}>
                    {(CURRENCIES.includes(minCurrency || currency) ? CURRENCIES : [minCurrency || currency, ...CURRENCIES]).map((c) => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </Field>
              </div>
            </CardBody>
          </Card>
          ) : null}

          {usesZones ? (
          <Card>
            <button type="button" aria-expanded={ownOpen} aria-controls="own-delivery" onClick={() => setOwnOpen((v) => !v)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-5">
              <span className="min-w-0 flex-1"><span className="block text-base font-semibold text-ink">{t("dr.own.title")}</span><span className="block text-sm text-muted">{t("dr.own.help")}</span></span>
              <ChevronDown className={`size-5 shrink-0 text-muted transition-transform ${ownOpen ? "rotate-180" : ""}`} aria-hidden />
            </button>
            <div id="own-delivery" hidden={!ownOpen} className="border-t border-hairline">
            <CardHeader title={t("catalog.fulfilment.zones")} description={t("catalog.fulfilment.zonesHint")} />
            <CardBody className="space-y-4">
              <datalist id="ru-cities">{RU_CITIES.map((c) => <option key={c.en} value={c.en} label={c.ru} />)}</datalist>
              {zones.length === 0 ? <p className="text-sm text-muted">{t("catalog.fulfilment.noZones")}</p> : null}
              {zones.map((z, i) => (
                <div key={i} className="space-y-3 rounded-2xl border border-hairline p-3">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_1.2fr_0.8fr_0.7fr]">
                    <Field label={t("catalog.fulfilment.city")}><Input className={ctl} list="ru-cities" value={z.city} maxLength={80} onChange={(e) => upd(i, { city: e.target.value })} /></Field>
                    <Field label={t("catalog.fulfilment.district")}><Input className={ctl} value={z.district} maxLength={80} onChange={(e) => upd(i, { district: e.target.value })} /></Field>
                    <Field label={t("catalog.fulfilment.fee")}><Input className={ctl} inputMode="decimal" value={z.fee} onChange={(e) => upd(i, { fee: e.target.value })} /></Field>
                    <Field label={t("catalog.field.currency")}>
                      <Select className={ctl} value={z.currency} onChange={(e) => upd(i, { currency: e.target.value })}>
                        {(CURRENCIES.includes(z.currency) ? CURRENCIES : [z.currency, ...CURRENCIES]).map((c) => <option key={c} value={c}>{c}</option>)}
                      </Select>
                    </Field>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={t("catalog.fulfilment.eta")}><Input className={ctl} inputMode="numeric" value={z.eta} onChange={(e) => upd(i, { eta: e.target.value })} /></Field>
                  </div>
                  {fieldErrors[i] ? <p role="alert" className="text-sm text-destructive-text">{fieldErrors[i]}</p> : null}
                  <div className="flex min-h-12 items-center justify-between gap-3">
                    <span className="flex items-center gap-3 text-sm font-medium text-ink">
                      <Switch checked={z.active} onCheckedChange={(v) => upd(i, { active: v })} label={t("catalog.fulfilment.active")} />
                      {z.active ? t("catalog.fulfilment.active") : t("catalog.fulfilment.inactive")}
                    </span>
                    <Button type="button" variant="ghost" onClick={() => { setZones((all) => all.filter((_, j) => j !== i)); touch() }} className="h-12 text-destructive-text md:h-11">
                      <Trash2 />
                      {t("action.remove")}
                    </Button>
                  </div>
                </div>
              ))}
              <Button type="button" variant="secondary" className="h-12 md:h-11" onClick={() => { setZones((all) => [...all, { city: "", district: "", fee: "0", currency, active: true, eta: "" }]); touch() }}>
                <Plus />
                {t("catalog.fulfilment.addZone")}
              </Button>
            </CardBody>
            </div>
          </Card>
          ) : null}

          <Card>
            <CardHeader title={t("catalog.fulfilment.unlocks")} />
            <CardBody>
              <ul className="space-y-3">
                {[
                  { ok: hasPickup, label: t("catalog.fulfilment.unlock.pickup"), help: t("catalog.fulfilment.unlock.pickupHelp") },
                  { ok: hasZone || deliveryRequests, label: t(usesZones ? "catalog.fulfilment.unlock.delivery" : "dr.title"), help: t(usesZones ? "catalog.fulfilment.unlock.deliveryHelp" : "dr.help") },
                  { ok: true, label: t("catalog.fulfilment.unlock.digital"), help: t("catalog.fulfilment.unlock.digitalHelp") },
                ].map((u) => (
                  <li key={u.label} className="flex items-start gap-3">
                    {u.ok ? <Check className="mt-0.5 size-5 shrink-0 rounded-full bg-success-surface p-0.5 text-success-text" aria-hidden /> : <Circle className="mt-0.5 size-5 shrink-0 text-subtle" aria-hidden />}
                    <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold text-ink">{u.label}</p><p className="text-sm text-muted">{u.help}</p></div>
                    <Chip tone={u.ok ? "success" : "neutral"}>{t(u.ok ? "setup.done" : "setup.todo")}</Chip>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>

          <StickyBar shell note={dirty ? t("catalog.form.unsaved") : undefined}>
            <Button type="submit" size="lg" busy={busy} disabled={!dirty}>{t("action.save")}</Button>
          </StickyBar>
        </form>
      )}
    </div>
  )
}
