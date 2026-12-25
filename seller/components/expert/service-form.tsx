"use client"
import * as React from "react"
import { useRouter } from "next/navigation"
import { Banner, Button, Chip, ConfirmDialog, Field, Input, LanguageTabs, PageHeader, Select, StatusBadge, Tabs, Textarea, useToast } from "@ciuna/ui-web"
import { FlagSelect, useCurrencyOptions } from "@/components/flag-select"
import { ImageUpload } from "@/components/image-upload"
import { BackButton, BoxedInput, FieldLabel, Group, StickyBar } from "@/components/flow/parts"
import { api } from "@/lib/api"
import { invalidate } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { CURRENCIES, FULFILLMENT_KEYS, SERVICES_KEY, useExpertError, type ExpertService } from "./shared"
import { browserTimeZone, formatDuration, timeZoneList } from "./logic"
import { UnitInput } from "./unit-input"

interface FormState {
  title: string
  short: string
  image: string | null
  pricing: "hourly" | "fixed"
  amount: string
  currency: string
  duration: number | null
  minSession: number | null
  maxSession: number | null
  fulfillment: "online" | "in_person" | "both"
  instructions: string
  lead: number | null
  cutoff: number | null
  timezone: string
  translations: Record<string, { title: string; short_description: string }>
}

function initial(s: ExpertService | null, defaultCurrency: string): FormState {
  const pricing = s?.pricing_type === "fixed" ? "fixed" : "hourly"
  return {
    title: s?.title ?? "",
    short: s?.short_description ?? "",
    image: s?.image_url ?? null,
    pricing,
    amount: s ? String((pricing === "fixed" ? s.fixed_amount : s.hourly_rate) ?? "") : "",
    currency: (s ? (pricing === "fixed" ? s.fixed_currency : s.hourly_currency) : null) ?? defaultCurrency,
    duration: s?.default_duration_minutes ?? 60,
    minSession: s?.min_session_minutes ?? null,
    maxSession: s?.max_session_minutes ?? null,
    fulfillment: s?.fulfillment_type ?? "online",
    instructions: s?.meeting_instructions ?? "",
    lead: s?.booking_lead_minutes ?? 120,
    cutoff: s?.payment_cutoff_minutes ?? 60,
    timezone: s ? s.timezone : browserTimeZone(),
    translations: Object.fromEntries(Object.entries(s?.translations ?? {}).map(([l, v]) => [l, { title: v?.title ?? "", short_description: v?.short_description ?? "" }])),
  }
}

/** `embedded`: inside the right-hand sheet, with no page header; the sheet keeps it open after saving. */
export function ServiceForm({ service, embedded, onDirtyChange, onSaved }: { service: ExpertService | null; embedded?: boolean; onDirtyChange?: (dirty: boolean) => void; onSaved?: (id: string) => void }) {
  const { t } = useT()
  const router = useRouter()
  const toast = useToast()
  const errText = useExpertError()
  const { merchant } = useSeller()
  const languages = merchant?.languages?.length ? merchant.languages : ["en"]
  const defaultLang = merchant?.default_language && languages.includes(merchant.default_language) ? merchant.default_language : languages[0]
  const startRef = React.useRef<FormState>(initial(service, merchant?.default_currency ?? "RUB"))
  const [f, setF] = React.useState<FormState>(startRef.current)
  const [lang, setLang] = React.useState(defaultLang)
  const [submitted, setSubmitted] = React.useState(false)
  const [publishTried, setPublishTried] = React.useState(false)
  const [busy, setBusy] = React.useState<null | "draft" | "publish" | "unpublish">(null)
  const [error, setError] = React.useState<string | null>(null)
  const [confirm, setConfirm] = React.useState(false)
  const [published, setPublished] = React.useState(Boolean(service?.is_published))
  const [savedId, setSavedId] = React.useState<string | null>(service?.id ?? null)

  const dirty = JSON.stringify(f) !== JSON.stringify(startRef.current)
  React.useEffect(() => { onDirtyChange?.(dirty) }, [dirty]) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener("beforeunload", h)
    return () => window.removeEventListener("beforeunload", h)
  }, [dirty])

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((cur) => ({ ...cur, [k]: v }))
  const zones = React.useMemo(() => timeZoneList(f.timezone), [f.timezone])
  const currencies = React.useMemo(() => (CURRENCIES.includes(f.currency) ? CURRENCIES : [f.currency, ...CURRENCIES]), [f.currency])
  const currencyOpts = useCurrencyOptions(currencies)
  const live = merchant?.status === "live"
  const PRESETS = [15, 30, 45, 60, 90, 120]
  const [otherDuration, setOtherDuration] = React.useState(Boolean(f.duration && !PRESETS.includes(f.duration)))
  const symbol = React.useMemo(() => { try { return new Intl.NumberFormat("en", { style: "currency", currency: f.currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? f.currency } catch { return f.currency } }, [f.currency])
  const units = { h: t("expert.unit.h"), min: t("expert.unit.min") }

  const amountNum = Number(f.amount.replace(",", "."))
  const errs = {
    title: !f.title.trim() ? t("expert.form.err.title") : null,
    amount: !(amountNum > 0) ? t("expert.form.err.amount") : null,
    duration: !f.duration || f.duration <= 0 ? t("expert.form.err.duration") : null,
    range: f.minSession && f.maxSession && f.minSession > f.maxSession ? t("expert.form.err.range") : null,
    lead: f.lead == null || f.lead < 0 ? t("expert.form.err.number") : null,
    cutoff: f.cutoff == null || f.cutoff < 0 ? t("expert.form.err.number") : null,
  }
  const instructionsMissing = !f.instructions.trim() ? t("expert.form.err.instructions") : null
  const show = <K extends keyof typeof errs>(k: K) => (submitted ? errs[k] : null)

  // The default language lives in title/short_description; others in translations.
  const tr = (l: string) => (l === defaultLang ? { title: f.title, short_description: f.short } : f.translations[l] ?? { title: "", short_description: "" })
  const setTr = (l: string, patch: Partial<{ title: string; short_description: string }>) => {
    if (l === defaultLang) {
      if (patch.title !== undefined) set("title", patch.title)
      if (patch.short_description !== undefined) set("short", patch.short_description)
    } else setF((cur) => ({ ...cur, translations: { ...cur.translations, [l]: { ...(cur.translations[l] ?? { title: "", short_description: "" }), ...patch } } }))
  }
  const filled = Object.fromEntries(languages.map((l) => [l, Boolean(tr(l).title.trim())]))

  function body(publish: boolean) {
    const translations: Record<string, { title: string; short_description: string }> = {}
    for (const l of languages) if (l !== defaultLang && (f.translations[l]?.title?.trim() || f.translations[l]?.short_description?.trim())) translations[l] = f.translations[l]
    return {
      title: f.title.trim(),
      short_description: f.short.trim() || null,
      image_url: f.image,
      pricing_type: f.pricing,
      ...(f.pricing === "hourly" ? { hourly_rate: amountNum, hourly_currency: f.currency } : { fixed_amount: amountNum, fixed_currency: f.currency }),
      default_duration_minutes: f.duration,
      min_session_minutes: f.pricing === "hourly" ? f.minSession : null,
      max_session_minutes: f.pricing === "hourly" ? f.maxSession : null,
      fulfillment_type: f.fulfillment,
      meeting_instructions: f.instructions.trim(),
      booking_lead_minutes: f.lead,
      payment_cutoff_minutes: f.cutoff,
      timezone: f.timezone,
      translations,
      is_published: publish,
    }
  }

  async function save(publish: boolean) {
    setSubmitted(true)
    if (publish) setPublishTried(true)
    setError(null)
    if (Object.values(errs).some(Boolean)) return
    if (publish && instructionsMissing) return
    setBusy(publish ? "publish" : "draft")
    try {
      const res = savedId
        ? await api<{ service: ExpertService }>(`/api/merchant/expert/services/${savedId}`, { method: "PATCH", json: body(publish) })
        : await api<{ service: ExpertService }>("/api/merchant/expert/services", { method: "POST", json: body(publish) })
      invalidate("expert/")
      startRef.current = f
      setPublished(res.service.is_published)
      setReview({ review: res.service.review_status ?? null, note: res.service.review_note ?? null })
      toast.show(publish ? t("expert.form.toast.published") : t("expert.form.toast.saved"))
      if (!savedId) {
        setSavedId(res.service.id)
        if (!embedded) router.replace(`/services/${res.service.id}`)
      } else setF((c) => ({ ...c }))
      onDirtyChange?.(false)
      onSaved?.(res.service.id)
    } catch (e) {
      setError(errText(e))
      if (!embedded) window.scrollTo({ top: 0, behavior: "smooth" })
    } finally {
      setBusy(null)
    }
  }

  async function unpublish() {
    if (!savedId) return
    setBusy("unpublish")
    setError(null)
    try {
      await api(`/api/merchant/expert/services/${savedId}`, { method: "DELETE" })
      invalidate("expert/")
      setPublished(false)
      setConfirm(false)
      toast.show(t("expert.form.toast.unpublished"))
    } catch (e) {
      setConfirm(false)
      setError(errText(e))
      if (!embedded) window.scrollTo({ top: 0, behavior: "smooth" })
    } finally {
      setBusy(null)
    }
  }

  // Review state from the last save (a save of new content puts the service back to pending).
  const [{ review, note }, setReview] = React.useState({ review: service?.review_status ?? null, note: service?.review_note ?? null })
  // Mirrors serviceContentChanged in the API.
  const contentOf = (x: FormState) => JSON.stringify([x.title.trim(), x.short.trim(), x.image, x.instructions.trim(), x.pricing, x.fulfillment, x.duration, Object.entries(x.translations).filter(([, v]) => v.title.trim() || v.short_description.trim())])
  const willReview = review === "approved" && contentOf(f) !== contentOf(startRef.current)

  const actions = (
    <>
      <Button variant="secondary" size="lg" onClick={() => save(published)} busy={busy === "draft"} disabled={busy !== null || (!dirty && Boolean(savedId))}>
        {published ? t("action.save") : t("expert.form.save_draft")}
      </Button>
      {!published ? <Button size="lg" onClick={() => save(true)} busy={busy === "publish"} disabled={busy !== null || !live}>{t("expert.form.publish")}</Button> : null}
    </>
  )

  return (
    <div className={embedded ? "flex min-h-full flex-col" : "mx-auto w-full max-w-2xl"}>
      {embedded ? (savedId ? <div className="mb-3 flex justify-end"><StatusBadge status={published ? "live" : "draft"} label={published ? t("status.live") : t("status.draft")} /></div> : null) : (
        <PageHeader
          back={<BackButton href="/services" label={t("expert.services.title")} />}
          title={service || savedId ? t("expert.form.edit") : t("expert.form.new")}
          action={savedId ? <StatusBadge status={published ? "live" : "draft"} label={published ? t("status.live") : t("status.draft")} /> : undefined}
        />
      )}

      <div className={embedded ? "flex flex-1 flex-col gap-3.5" : "flex flex-col gap-3.5 pb-4"}>
        {error ? <Banner tone="destructive" title={error} /> : null}
        {!live ? <Banner tone="warning" title={t("expert.form.notlive.title")}>{t("errors.MERCHANT_NOT_LIVE")}</Banner> : null}
        {review === "rejected" ? (
          <Banner tone="destructive" title={t("expert.form.rejected")}>{note ? t("catalog.review.rejected", { note }) : null}</Banner>
        ) : review === "pending" ? <Banner tone="warning" title={t("expert.form.review")} /> : null}

        <section aria-label={t("expert.form.photo")} className="flex items-center gap-4">
          <ImageUpload compact className="w-36 shrink-0" value={f.image} onChange={(u) => set("image", u)} folder="services" label={t(f.image ? "image.replace" : "expert.form.photo.add")} />
          <div className="min-w-0">
            <p className="text-base font-semibold text-ink">{t("expert.form.photo")}</p>
            <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("expert.form.photo.hint")}</p>
          </div>
        </section>

        <LanguageTabs languages={languages} defaultLanguage={defaultLang} active={lang} onChange={setLang} filled={filled} />
        <Field key={`t-${lang}`} label={t("expert.form.title")} required={lang === defaultLang} error={lang === defaultLang ? show("title") : null}>
          <Input value={tr(lang).title} onChange={(e) => setTr(lang, { title: e.target.value })} maxLength={200} placeholder={t("expert.form.title.ph")} />
        </Field>
        <Field key={`s-${lang}`} label={t("expert.form.short")} hint={lang === defaultLang ? undefined : t("expert.form.lang.hint")}>
          <Textarea rows={3} value={tr(lang).short_description} onChange={(e) => setTr(lang, { short_description: e.target.value })} maxLength={1000} />
        </Field>

        <Tabs value={f.pricing} onChange={(v) => set("pricing", v as "hourly" | "fixed")} items={[{ value: "fixed", label: t("expert.pricing.fixed") }, { value: "hourly", label: t("expert.pricing.hourly") }]} />
        <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2.5">
          <Field label={f.pricing === "hourly" ? t("expert.form.rate") : t("expert.form.price")} required error={show("amount")}>
            <BoxedInput prefix={symbol} inputMode="decimal" value={f.amount} onChange={(e) => set("amount", e.target.value)} />
          </Field>
          <Field label={t("expert.form.currency")}>
            <FlagSelect short title={t("expert.form.currency")} value={f.currency} onChange={(v) => set("currency", v)} options={currencyOpts} />
          </Field>
        </div>
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("expert.form.quote.note")}</p>

        <div>
          <FieldLabel>{t("expert.form.duration.default")}</FieldLabel>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("expert.form.duration.default")}>
            {PRESETS.map((m) => <Chip key={m} selected={!otherDuration && f.duration === m} onClick={() => { setOtherDuration(false); set("duration", m) }}>{formatDuration(m, units)}</Chip>)}
            <Chip selected={otherDuration} onClick={() => setOtherDuration(true)}>{t("expert.form.duration.other")}</Chip>
          </div>
          {otherDuration ? <div className="mt-3"><Field label={t("expert.form.duration.default")} hint={f.duration ? formatDuration(f.duration, units) : undefined} error={show("duration")}><UnitInput value={f.duration} onChange={(v) => set("duration", v)} /></Field></div> : show("duration") ? <p role="alert" className="mt-1.5 text-sm text-destructive-text">{show("duration")}</p> : null}
        </div>
        {f.pricing === "hourly" ? (
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label={t("expert.form.duration.min")} hint={t("expert.form.optional")} error={show("range")}>
              <UnitInput allowEmpty value={f.minSession} onChange={(v) => set("minSession", v)} />
            </Field>
            <Field label={t("expert.form.duration.max")} hint={t("expert.form.optional")}>
              <UnitInput allowEmpty value={f.maxSession} onChange={(v) => set("maxSession", v)} />
            </Field>
          </div>
        ) : null}

        <div>
          <FieldLabel>{t("expert.form.delivery.mode")}</FieldLabel>
          <Tabs value={f.fulfillment} onChange={(v) => set("fulfillment", v as FormState["fulfillment"])} items={(Object.keys(FULFILLMENT_KEYS) as Array<keyof typeof FULFILLMENT_KEYS>).map((k) => ({ value: k, label: t(FULFILLMENT_KEYS[k]) }))} />
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label={t("expert.form.lead")} hint={t("expert.form.lead.hint")} error={show("lead")}>
            <UnitInput value={f.lead} onChange={(v) => set("lead", v)} />
          </Field>
          <Field label={t("expert.form.cutoff")} hint={t("expert.form.cutoff.hint")} error={show("cutoff")}>
            <UnitInput value={f.cutoff} onChange={(v) => set("cutoff", v)} />
          </Field>
        </div>
        <Field label={t("expert.form.timezone")} hint={t("expert.form.timezone.hint")}>
          <Select value={f.timezone} onChange={(e) => set("timezone", e.target.value)}>{zones.map((z) => <option key={z} value={z}>{z}</option>)}</Select>
        </Field>
        <Field label={t("expert.form.instructions")} hint={t("expert.form.instructions.hint")} error={publishTried ? instructionsMissing : null}>
          <Textarea rows={4} value={f.instructions} onChange={(e) => set("instructions", e.target.value)} maxLength={2000} />
        </Field>

        {willReview ? <Banner tone="warning" title={t("expert.form.review.will")} /> : <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("expert.form.review.hint")}</p>}

        {savedId && published ? (
          <Group footer={t("expert.form.unpublish.body")}>
            <div className="flex items-center justify-between gap-3 p-4">
              <p className="min-w-0 text-base font-semibold text-ink">{t("expert.form.unpublish.title")}</p>
              <Button variant="secondary" className="shrink-0" onClick={() => setConfirm(true)}>{t("expert.form.unpublish.action")}</Button>
            </div>
          </Group>
        ) : null}

        {embedded ? (
          <div className="sticky -bottom-4 z-10 -mx-5 -mb-4 mt-auto border-t border-hairline bg-white px-5 py-3">
            {dirty ? <p className="mb-2 text-center text-[13px] font-medium text-ink-2">{t("expert.form.unsaved")}</p> : null}
            <div className="flex gap-2 [&>*]:flex-1">{actions}</div>
          </div>
        ) : (
          <StickyBar shell note={dirty ? t("expert.form.unsaved") : undefined}>{actions}</StickyBar>
        )}
      </div>

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={t("expert.form.unpublish.confirm")} description={t("expert.form.unpublish.confirm.body")} confirmLabel={t("expert.form.unpublish.action")} cancelLabel={t("action.cancel")} destructive busy={busy === "unpublish"} onConfirm={unpublish} />
    </div>
  )
}
