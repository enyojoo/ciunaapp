"use client"
import * as React from "react"
import { Button, Chip, Field, Icon, Input,  Select, Sheet, Tabs, Textarea, useToast, Banner, LANGUAGE_LABELS } from "@ciuna/ui-web"
import { FieldLabel, FieldRow, Group, Row, StickyBar } from "@/components/flow/parts"
import { RequirePermission } from "@/components/no-access"
import { api, ApiError } from "@/lib/api"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { ImageUpload } from "@/components/image-upload"
import { countryOptions } from "@/lib/countries"
import { FlagSelect, useCountryOptions, useCurrencyOptions } from "@/components/flag-select"
import { LOCALE_LIST } from "@/locales"
import { CommunityChips } from "@/components/community-chips"
import { CityChips } from "@/components/profile/city-chips"
import { CredentialsCard } from "@/components/expert/credentials-card"
import { SectionHeader } from "@/components/settings/section-header"

const CURRENCIES = ["RUB", "USD", "EUR", "CNY", "NGN", "GHS", "KES", "BRL"]

export function ProfileSection() {
  return <RequirePermission permission="profile"><ProfilePageContent /></RequirePermission>
}

function ProfilePageContent() {
  const { merchant, refresh, can } = useSeller()
  const { t, locale } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const [f, setF] = React.useState(() => seed(merchant))
  const [lang, setLang] = React.useState(merchant?.default_language || "en")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [preview, setPreview] = React.useState(false)
  const countryOpts = useCountryOptions()
  const currencyOpts = useCurrencyOptions(CURRENCIES)
  const dirty = React.useRef(false)

  React.useEffect(() => { if (merchant && !dirty.current) setF(seed(merchant)) }, [merchant])
  React.useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault() }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [])
  if (!merchant) return null
  const editable = can("profile") && merchant.status !== "suspended"
  const set = (patch: Partial<typeof f>) => { dirty.current = true; setF((p) => ({ ...p, ...patch })) }

  async function save() {
    setBusy(true); setError(null)
    try {
      await api("/api/merchant/profile", { method: "PATCH", json: { display_name: f.display_name, languages: f.languages, default_language: f.languages.includes(merchant!.default_language) ? merchant!.default_language : f.languages[0], description: f.description, contact_email: f.contact_email, contact_phone: f.contact_phone, website: f.website, logo_url: f.logo_url, cover_url: f.cover_url, default_currency: f.default_currency, operating_country: f.operating_country, ...(["draft", "rejected"].includes(merchant?.status ?? "") ? { country: f.country } : {}), ...(merchant?.type === "store" ? { communities: f.communities } : {}), ...(JSON.stringify(f.name_translations) !== JSON.stringify(merchant?.name_translations ?? {}) ? { name_translations: f.name_translations } : {}), ...(merchant?.type === "store" && f.cuisine.trim() !== (merchant.cuisine ?? "") ? { cuisine: f.cuisine.trim() } : {}), ...(merchant?.type === "expert" && f.intro_video_url.trim() !== (merchant.intro_video_url ?? "") ? { intro_video_url: f.intro_video_url.trim() } : {}), ...(merchant?.type === "expert" ? { ...(f.headline.trim() !== (merchant.headline ?? "") ? { headline: f.headline.trim() } : {}), ...(JSON.stringify(f.service_cities) !== JSON.stringify(merchant.service_cities ?? []) ? { service_cities: f.service_cities } : {}) } : {}) } })
      dirty.current = false
      await refresh(); toast.show(t("state.saved"))
    } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) } finally { setBusy(false) }
  }

  return (
    <div className="w-full max-w-3xl">
      <SectionHeader title={t(merchant.type === "store" ? "more.storeProfile" : "more.expertProfile")} description={t("profile.subtitle")} />
      {error ? <div className="mb-4"><Banner tone="destructive" title={error} /></div> : null}
      <div className="flex flex-col gap-3.5 pb-4">
        <div className="relative mb-3.5">
          <ImageUpload aspect="aspect-[16/7] max-h-60" folder="cover" label={t("profile.cover.upload")} value={f.cover_url} onChange={(u) => set({ cover_url: u })} />
          <ImageUpload compact className="absolute -bottom-3.5 left-3 size-14 rounded-[14px] ring-4 ring-background" aspect="aspect-square" folder="logo" label={t("setup.logo.upload")} value={f.logo_url} onChange={(u) => set({ logo_url: u })} />
        </div>
        <div className="h-1" />
        <Field label={t(merchant.type === "store" ? "onb.name.store" : "onb.name.expert")} required><Input disabled={!editable} value={f.display_name} maxLength={80} onChange={(e) => set({ display_name: e.target.value })} /></Field>
        {merchant.type === "expert" ? (
          <Field label={t("profile.headline")} hint={`${t("profile.headline.hint")} · ${f.headline.length}/80`}>
            <Input disabled={!editable} value={f.headline} maxLength={80} onChange={(e) => set({ headline: e.target.value })} />
          </Field>
        ) : null}
        <div>
          <FieldLabel>{t("onb.languages")}</FieldLabel>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("onb.languages")}>
            {LOCALE_LIST.map((l) => {
              const on = f.languages.includes(l)
              // At least one stays chosen.
              const locked = !editable || (on && f.languages.length === 1)
              return (
                <span key={l} className={locked ? "pointer-events-none" + (editable ? "" : " opacity-50") : undefined}>
                  <Chip selected={on} onClick={() => {
                    if (locked) return
                    const next = on ? f.languages.filter((x) => x !== l) : [...f.languages, l]
                    set({ languages: next })
                    if (!next.includes(lang)) setLang(next[0])
                  }}>{LANGUAGE_LABELS[l]}</Chip>
                </span>
              )
            })}
          </div>
          <p className="mt-2 text-[13px] font-medium leading-[18px] text-ink-2">{t("profile.languages.hint")}</p>
        </div>
        {f.languages.length > 1 ? <Tabs value={lang} onChange={setLang} items={f.languages.map((l) => ({ value: l, label: LANGUAGE_LABELS[l] ?? l }))} /> : null}
        {lang !== merchant.default_language ? (
          <Field label={t("profile.nameIn", { language: LANGUAGE_LABELS[lang] ?? lang })} hint={t("profile.nameIn.hint")}>
            <Input disabled={!editable} value={f.name_translations[lang] || ""} maxLength={80} onChange={(e) => set({ name_translations: { ...f.name_translations, [lang]: e.target.value } })} />
          </Field>
        ) : null}
        <Field label={t("profile.description")} hint={t("profile.description.hint")}>
          <Textarea disabled={!editable} rows={5} maxLength={2000} value={f.description[lang] || ""} onChange={(e) => set({ description: { ...f.description, [lang]: e.target.value } })} />
        </Field>
        {merchant.type === "store" && merchant.service_line !== "mart" ? (
          <Field label={t("profile.cuisine")} hint={t("profile.cuisine.hint")}>
            <Input disabled={!editable} value={f.cuisine} maxLength={60} onChange={(e) => set({ cuisine: e.target.value })} />
          </Field>
        ) : null}
        {merchant.type === "expert" ? (
          <Field label={t("profile.video")} hint={t("profile.video.hint")}>
            <Input type="url" disabled={!editable} value={f.intro_video_url} maxLength={300} placeholder="https://" onChange={(e) => set({ intro_video_url: e.target.value })} />
          </Field>
        ) : null}
        {merchant.type === "store" ? (
          <CommunityChips value={f.communities} onChange={(n) => set({ communities: n })} disabled={!editable} />
        ) : null}
        {merchant.type === "expert" ? (
          <div>
            <FieldLabel>{t("profile.meet.title")}</FieldLabel>
            <CityChips value={f.service_cities} onChange={(n) => set({ service_cities: n })} disabled={!editable} label={t("profile.meet.title")} />
            <p className="mt-1 text-[13px] font-medium leading-[18px] text-ink-2">{t("profile.meet.hint")}</p>
          </div>
        ) : null}
        <Group>
          <Row icon="search" title={t("profile.preview")} chevron onClick={() => setPreview(true)} />
        </Group>
        <Group title={t("profile.contact")}>
          <FieldRow><Field label={t("auth.email")}><Input type="email" disabled={!editable} value={f.contact_email} onChange={(e) => set({ contact_email: e.target.value })} /></Field></FieldRow>
          <FieldRow><Field label={t("profile.phone")}><Input type="tel" disabled={!editable} value={f.contact_phone} onChange={(e) => set({ contact_phone: e.target.value })} /></Field></FieldRow>
          <FieldRow><Field label={t("profile.website")} hint="https://"><Input disabled={!editable} value={f.website} onChange={(e) => set({ website: e.target.value })} /></Field></FieldRow>
          <FieldRow><Field label={t("profile.currency")}><FlagSelect title={t("profile.currency")} disabled={!editable} value={f.default_currency} onChange={(v) => set({ default_currency: v })} options={currencyOpts} /></Field></FieldRow>
          <FieldRow><Field label={t("onb.country")} hint={["draft", "rejected"].includes(merchant.status) ? undefined : t("onb.country.locked")}><FlagSelect title={t("onb.country")} disabled={!editable || !["draft", "rejected"].includes(merchant.status)} value={f.country} onChange={(v) => set({ country: v })} options={countryOpts} /></Field></FieldRow>
          <FieldRow><Field label={t("onb.operating")}><FlagSelect title={t("onb.operating")} disabled={!editable} value={f.operating_country} onChange={(v) => set({ operating_country: v })} options={countryOpts} /></Field></FieldRow>
        </Group>
        {merchant.type === "expert" ? <CredentialsCard editable={editable} /> : null}
        <StickyBar shell>
          <Button size="lg" variant="secondary" onClick={() => setPreview(true)}>{t("profile.preview.short")}</Button>
          {editable ? <Button size="lg" onClick={save} busy={busy}>{t("action.save")}</Button> : null}
        </StickyBar>
      </div>
      <Sheet open={preview} onOpenChange={setPreview} title={t("profile.preview")} description={t("profile.preview.hint")}>
        <PreviewCard f={f} lang={lang} type={merchant.type} defaultLang={merchant.default_language} />
      </Sheet>
    </div>
  )
}

function PreviewCard({ f, lang, type, defaultLang }: { f: ReturnType<typeof seed>; lang: string; type: "store" | "expert"; defaultLang: string }) {
  const { t } = useT()
  const desc = f.description[lang] || f.description[defaultLang] || Object.values(f.description).find(Boolean) || ""
  const line = type === "expert" ? f.headline.trim() || desc : desc
  const cities = f.service_cities
  return (
    <div className="overflow-hidden rounded-[20px] bg-white shadow-raised ring-1 ring-hairline">
      <div className="aspect-[16/7] w-full bg-plate-quiet">
        {f.cover_url ? <img src={f.cover_url} alt="" className="size-full object-cover" /> : <div className="flex size-full items-center justify-center text-ink-2"><Icon name="camera" size={24} /></div>}
      </div>
      <div className="relative flex flex-col gap-2 px-4 pb-4 pt-9">
        <div className={`absolute -top-7 left-4 size-14 overflow-hidden bg-plate-quiet ring-4 ring-white ${type === "store" ? "rounded-[14px]" : "rounded-full"}`}>
          {f.logo_url ? <img src={f.logo_url} alt="" className="size-full object-cover" /> : <span className="flex size-full items-center justify-center text-lg font-bold text-ink">{(f.display_name.trim()[0] || "?").toUpperCase()}</span>}
        </div>
        <p className="text-[17px] font-bold leading-6 text-ink">{f.display_name.trim() || t(type === "store" ? "onb.name.store" : "onb.name.expert")}</p>
        {line ? <p className="break-words text-[15px] leading-[22px] text-ink-2">{line}</p> : <p className="text-[15px] leading-[22px] text-ink-2">{t("profile.preview.nodesc")}</p>}
        {cities.length ? (
          <p className="flex items-center gap-1.5 text-[13px] font-medium leading-[18px] text-ink-2"><Icon name="pin" size={14} />{t(type === "store" ? "profile.preview.delivers" : "profile.preview.meets", { cities: cities.join(", ") })}</p>
        ) : null}
        {type === "store" && f.communities.length ? (
          <div className="flex flex-wrap gap-1.5 pt-1">{f.communities.map((id) => <Chip key={id}>{t(`community.${id}`)}</Chip>)}</div>
        ) : null}
      </div>
    </div>
  )
}

function seed(m: ReturnType<typeof useSeller>["merchant"]) {
  return {
    display_name: m?.display_name || "",
    languages: (m?.languages?.length ? m.languages : ["en"]) as string[],
    description: (m?.description || {}) as Record<string, string>,
    contact_email: m?.contact_email || "",
    contact_phone: m?.contact_phone || "",
    website: m?.website || "",
    logo_url: m?.logo_url ?? null,
    cover_url: m?.cover_url ?? null,
    default_currency: m?.default_currency || "RUB",
    country: m?.country || "RU",
    operating_country: m?.operating_country || "RU",
    communities: (m?.communities || []) as string[],
    headline: m?.headline ?? "",
    name_translations: (m?.name_translations || {}) as Record<string, string>,
    cuisine: m?.cuisine ?? "",
    intro_video_url: m?.intro_video_url ?? "",
    service_cities: (m?.service_cities || []) as string[],
  }
}
