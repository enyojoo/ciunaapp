"use client"
import * as React from "react"
import { useRouter } from "next/navigation"
import { BrandLogo } from "@ciuna/shared"
import { Button, Chip, Field, Input, Banner, Globe, LANGUAGE_LABELS } from "@ciuna/ui-web"
import { BackButton, ChoiceTile, FieldLabel, Group, Heading, Row, SelectField, SelectRow, StickyBar } from "@/components/flow/parts"
import { api, ApiError } from "@/lib/api"
import { useSeller } from "@/lib/session"
import { useErrorText, useT, LOCALE_LIST } from "@/lib/i18n"
import { RegionLanguageRow } from "@/components/region-language"
import { CommunityChips } from "@/components/community-chips"
import { countryOptions } from "@/lib/countries"

export default function OnboardingPage() {
  const { t, locale, setLocale } = useT()
  const errText = useErrorText()
  const router = useRouter()
  const { ready, session, me, refresh } = useSeller()
  const [step, setStep] = React.useState<1 | 2>(1)
  const [kind, setKind] = React.useState<"food" | "mart" | "experts">("food")
  const type: "store" | "expert" = kind === "experts" ? "expert" : "store"
  const line: "food" | "mart" = kind === "mart" ? "mart" : "food"
  const [name, setName] = React.useState("")
  const [country, setCountry] = React.useState("RU")
  const [operating, setOperating] = React.useState("RU")
  const [languages, setLanguages] = React.useState<string[]>([locale])
  const [communities, setCommunities] = React.useState<string[]>([])
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const countries = React.useMemo(() => countryOptions(locale), [locale])

  // The token of an invite link (/onboarding?invite=…). It is kept through sign-in.
  const [linkToken, setLinkToken] = React.useState<string | null>(null)
  React.useEffect(() => { setLinkToken(new URLSearchParams(window.location.search).get("invite")) }, [])
  React.useEffect(() => { if (ready && !session) router.replace(`/login?next=${encodeURIComponent(`/onboarding${window.location.search}`)}`) }, [ready, session, router])

  const toggle = (l: string) => setLanguages((cur) => (cur.includes(l) ? (cur.length > 1 ? cur.filter((x) => x !== l) : cur) : [...cur, l]))

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (step === 1) { setStep(2); window.scrollTo({ top: 0 }); return }
    setBusy(true)
    setError(null)
    try {
      await api("/api/merchant/merchants", { method: "POST", merchantId: null, json: { type, displayName: name, country, operatingCountry: operating, languages, ...(type === "store" ? { line, communities } : {}) } })
      await refresh()
      router.replace("/settings?tab=business&section=verification")
    } catch (err) {
      setError(errText(err instanceof ApiError ? err.code : undefined))
      setBusy(false)
    }
  }

  async function accept(token: string) {
    setBusy(true)
    try {
      await api("/api/merchant/invites/accept", { method: "POST", merchantId: null, json: { token } })
      await refresh()
      router.replace("/")
    } catch (err) {
      setError(errText(err instanceof ApiError ? err.code : undefined))
      setBusy(false)
    }
  }

  const countryOpts = countries.map((c) => ({ value: c.code, label: c.name }))
  const meta = { food: { icon: "food", title: t("onb.kind.food"), body: t("onb.kind.food.body"), need: t("onb.kind.food.need") }, mart: { icon: "bag", title: t("onb.kind.mart"), body: t("onb.kind.mart.body"), need: t("onb.kind.mart.need") }, experts: { icon: "expert", title: t("onb.kind.experts"), body: t("onb.kind.experts.body"), need: t("onb.kind.experts.need") } } as const
  const tint = { food: ["#FFEFD9", "#8A3B00"], mart: ["#E4F4E9", "#14532D"], experts: ["#EFE7FF", "#4C1D95"] } as const
  const countryName = countries.find((c) => c.code === operating)?.name ?? operating

  return (
    <main className="mx-auto w-full max-w-[560px] px-4 pb-44 pt-8 md:pb-10 md:pt-12">
      <div className="mb-6 flex h-10 items-center">{step === 2 ? <BackButton onClick={() => setStep(1)} label={t("action.back")} /> : <BrandLogo size="lg" />}</div>

      <form onSubmit={create} noValidate className="flex flex-col gap-3.5">
        {step === 1 ? (
          <>
            <Heading title={t("onb.offer.title")} subtitle={t("onb.offer.subtitle")} />
            {error && step === 1 ? <Banner tone="destructive" title={error} /> : null}
            {linkToken && me && !me.invites?.some((i) => i.token === linkToken) ? (
              <Banner tone="neutral" title={t("onb.invite.link")} action={<Button type="button" size="sm" onClick={() => accept(linkToken)} busy={busy}>{t("onb.invite.accept")}</Button>} />
            ) : null}
            {me?.invites?.length ? (
              <div className="space-y-2">
                {me.invites.map((inv) => (
                  <Banner key={inv.id} tone="neutral" title={t("onb.invite", { name: inv.merchants.display_name })} action={<Button type="button" size="sm" onClick={() => accept(inv.token)} busy={busy}>{t("onb.invite.accept")}</Button>}>
                    {t(`role.${inv.role}`)}
                  </Banner>
                ))}
              </div>
            ) : null}
            {error ? <Banner tone="destructive" title={error} /> : null}
            <Group title={t("onb.where.title")}>
              <SelectRow flagCode={operating} title={countryName} meta={t("onb.where.meta")} value={operating} options={countryOpts} onChange={(v) => { setOperating(v); setCountry(v) }} />
              <RegionLanguageRow className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-plate-quiet focus-visible:ring-2 focus-visible:ring-ring" leading={<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-plate-quiet"><Globe className="size-5" aria-hidden /></span>} onPick={(l) => setLanguages([l])} />
            </Group>
            <div role="radiogroup" aria-label={t("onb.type")} className="flex flex-col gap-3.5">
              {(["food", "mart", "experts"] as const).map((k) => <ChoiceTile key={k} icon={meta[k].icon} line={k} title={meta[k].title} body={meta[k].body} need={meta[k].need} selected={kind === k} onSelect={() => setKind(k)} />)}
            </div>
            <StickyBar><Button type="submit" size="lg">{t("action.continue")}</Button></StickyBar>
          </>
        ) : (
          <>
            <Heading title={t(type === "store" ? "onb.account.store" : "onb.account.expert")} />
            {error ? <Banner tone="destructive" title={error} /> : null}
            <Group>
              <Row icon={meta[kind].icon} tint={[tint[kind][0], tint[kind][1]]} title={meta[kind].title} meta={t("onb.chosen", { line: t(`onb.line.${kind}.short`) })} />
            </Group>
            <Field label={t(type === "store" ? "onb.name.store" : "onb.name.expert")} hint={t(type === "store" ? "onb.name.storeHint" : "onb.name.expertHint")}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="organization" placeholder={t(type === "store" ? "onb.name.storePh" : "onb.name.expertPh")} /></Field>
            <SelectField flag label={t("onb.registered")} value={country} options={countryOpts} onChange={setCountry} />
            <SelectField flag label={t(type === "store" ? "onb.operating" : "onb.working")} value={operating} options={countryOpts} onChange={setOperating} />
            <div>
              <FieldLabel>{t("onb.languages")}</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {LOCALE_LIST.map((l) => <Chip key={l} selected={languages.includes(l)} onClick={() => toggle(l)}>{LANGUAGE_LABELS[l]}</Chip>)}
              </div>
            </div>
            {type === "store" ? <CommunityChips value={communities} onChange={setCommunities} /> : null}
            <StickyBar note={t("onb.foot")}><Button type="submit" size="lg" busy={busy} disabled={name.trim().length < 2}>{t(type === "store" ? "onb.create.store" : "onb.create.expert")}</Button></StickyBar>
          </>
        )}
      </form>
    </main>
  )
}
