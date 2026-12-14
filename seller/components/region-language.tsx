"use client"
import * as React from "react"
import { Check, ChevronRight, Globe, Search, Sheet } from "@ciuna/ui-web"
import { LOCALE_LIST, useT } from "@/lib/i18n"
import { countryName } from "@/lib/countries"
import { cn } from "@ciuna/ui-web"

/** Each language in its own name, with the English name beneath. No flags: a flag is a country, not a language. Same list as the app. */
export const LANGS: Record<string, { native: string; english: string; aliases: string }> = {
  en: { native: "English", english: "English", aliases: "inglés anglais английский 英语" },
  ru: { native: "Русский", english: "Russian", aliases: "russian russe ruso russo русский 俄语" },
  fr: { native: "Français", english: "French", aliases: "francais francés французский 法语" },
  es: { native: "Español", english: "Spanish", aliases: "espanol spanish espagnol испанский 西班牙语" },
  pt: { native: "Português", english: "Portuguese", aliases: "portugues portugais португальский 葡萄牙语" },
  zh: { native: "中文", english: "Chinese", aliases: "chinois chino китайский mandarin 汉语 中国" },
}

/** The regions live today. A new region pack adds a row here. */
export const REGIONS = [{ id: "RU" }] as const

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

export function Flag({ code, size = 32, className }: { code: string; size?: number; className?: string }) {
  const [failed, setFailed] = React.useState(false)
  const cc = code.trim().toLowerCase()
  const w = size <= 20 ? 40 : size <= 32 ? 80 : 160
  if (!/^[a-z]{2}$/.test(cc) || failed) return <span aria-hidden className={cn("inline-block shrink-0 rounded-full bg-plate-quiet", className)} style={{ width: size, height: size }} />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`https://flagcdn.com/w${w}/${cc}.png`} alt="" width={size} height={size} style={{ width: size, height: size }} onError={() => setFailed(true)} className={cn("shrink-0 rounded-full object-cover shadow-[inset_0_0_0_1px_rgba(20,22,28,.12)]", className)} />
}

/** The one place to change region and language: region first, then a searchable language list. Used from More and the sign-in screens. */
export function RegionLanguageSheet({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; onPick?: (l: string) => void }) {
  const { t, locale, setLocale } = useT()
  const [q, setQ] = React.useState("")
  React.useEffect(() => { if (!open) setQ("") }, [open])
  const list = React.useMemo(() => {
    const n = fold(q.trim())
    return LOCALE_LIST.filter((l) => !n || fold(`${LANGS[l].native} ${LANGS[l].english} ${LANGS[l].aliases}`).includes(n))
  }, [q])
  const plate = "overflow-hidden rounded-[20px] bg-white"
  const row = "relative flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-plate-quiet focus-visible:ring-2 focus-visible:ring-ring [&+&]:before:absolute [&+&]:before:inset-x-4 [&+&]:before:top-0 [&+&]:before:h-px [&+&]:before:bg-hairline"
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("region.title")}>
      <div className="space-y-4 px-4 pb-6">
        <section>
          <h3 className="px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2">{t("region.region")}</h3>
          <div className={plate}>
            {REGIONS.map((r) => (
              <div key={r.id} className={row}>
                <Flag code={r.id} />
                <span className="min-w-0 flex-1 text-base font-semibold leading-[22px]">{countryName(r.id, locale)}</span>
                <Check className="size-[18px] text-primary-text" aria-label={t("region.selected")} />
              </div>
            ))}
          </div>
        </section>
        <section>
          <h3 className="px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2">{t("region.language")}</h3>
          <label className="mb-3 flex min-h-11 items-center gap-2 rounded-[14px] bg-plate-quiet px-3 focus-within:ring-2 focus-within:ring-ring">
            <Search className="size-[18px] text-ink-2" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("region.search")} aria-label={t("region.search")} autoCapitalize="none" autoCorrect="off" className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-subtle" />
          </label>
          <div className={plate} role="radiogroup" aria-label={t("region.language")}>
            {list.map((l) => (
              <button key={l} type="button" role="radio" aria-checked={l === locale} onClick={() => { setLocale(l); onPick?.(l); onOpenChange(false) }} className={row}>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold leading-[22px]">{LANGS[l].native}</span>
                  <span className="block text-[13px] font-medium leading-[18px] text-ink-2">{LANGS[l].english}</span>
                </span>
                {l === locale ? <Check className="size-[18px] text-primary-text" aria-hidden /> : null}
              </button>
            ))}
          </div>
          {list.length === 0 ? <p className="py-4 text-center text-[13px] text-ink-2">{t("region.none")}</p> : null}
        </section>
      </div>
    </Sheet>
  )
}

/** "Region and language" row: flag, then "Russia · English". Opens the sheet. */
export function RegionLanguageRow({ className, leading, onPick }: { className?: string; leading?: React.ReactNode; onPick?: (l: string) => void }) {
  const { t, locale } = useT()
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={className}>
        {leading ?? <span className="flex size-10 shrink-0 items-center justify-center"><Flag code={REGIONS[0].id} /></span>}
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-[22px]">{t("region.title")}</span>
          <span className="block text-[13px] font-medium leading-[18px] text-ink-2">{countryName(REGIONS[0].id, locale)} · {LANGS[locale]?.native ?? "English"}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-subtle" aria-hidden />
      </button>
      <RegionLanguageSheet open={open} onOpenChange={setOpen} onPick={onPick} />
    </>
  )
}

/** Compact trigger for sign-in screens: the current language name opens the same sheet. */
export function LanguageButton() {
  const { locale } = useT()
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${LANGS[locale]?.native ?? "English"}`} className="inline-flex h-10 items-center gap-2 rounded-[14px] border border-input-edge bg-white px-3 text-sm font-semibold text-ink outline-none hover:bg-plate-quiet focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        <Globe className="size-[18px]" aria-hidden />{LANGS[locale]?.native ?? "English"}
      </button>
      <RegionLanguageSheet open={open} onOpenChange={setOpen} />
    </>
  )
}
