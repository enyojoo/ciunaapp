"use client"

import * as React from "react"
import { setMoneyLanguage } from "@ciuna/shared"
import { RU } from "./ru"

/**
 * Office text is written in English and looked up by that English: `t("Transfers")`. A missing Russian entry shows the
 * English. `t` is a plain function (usable in helpers and toasts); changing language remounts the tree, so call it
 * while rendering or handling an event, never at module level. Never translate anything sent to the API or to customers.
 */
export const OFFICE_LOCALES = [
  { code: "en", name: "English" },
  { code: "ru", name: "Русский" },
] as const
export type OfficeLocale = (typeof OFFICE_LOCALES)[number]["code"]

type Vars = Record<string, string | number>
const KEY = "ciuna.office.locale"
let current: OfficeLocale = "en"

const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : text)
/** "Open##state" tells two meanings of one English word apart; English shows without the suffix. */
const plain = (key: string) => key.split("##")[0]

export function t(key: string, vars?: Vars): string {
  const entry = current === "ru" ? RU[key] : undefined
  return fill(typeof entry === "string" ? entry : plain(key), vars)
}

/** Counted text: `tn(n, "{n} order", "{n} orders")`. The Russian entry, keyed by the plural, holds [one, few, many]. */
export function tn(n: number, one: string, other: string, vars?: Vars): string {
  const all = { n: n.toLocaleString(intlLocale("en-US")), ...vars }
  const forms = current === "ru" ? RU[other] : undefined
  if (Array.isArray(forms)) {
    const rule = new Intl.PluralRules("ru-RU").select(n)
    return fill(forms[rule === "one" ? 0 : rule === "few" ? 1 : 2], all)
  }
  return fill(plain(n === 1 ? one : other), all)
}

/** For dates and numbers: the page's usual English locale, or Russian. */
export function intlLocale(english: string = "en-US"): string {
  return current === "ru" ? "ru-RU" : english
}

const isLocale = (v: unknown): v is OfficeLocale => OFFICE_LOCALES.some((l) => l.code === v)

/** The choice made in this browser, else Russian for a Russian-language browser, else English. */
function detect(): OfficeLocale {
  try {
    const saved = localStorage.getItem(KEY)
    if (isLocale(saved)) return saved
  } catch {}
  const first = (navigator.languages?.length ? navigator.languages : [navigator.language]).map((l) => l.slice(0, 2)).find(isLocale)
  return first ?? "en"
}

const Ctx = React.createContext<{ locale: OfficeLocale; setLocale: (l: OfficeLocale) => void }>({ locale: "en", setLocale: () => {} })
export const useOfficeLocale = () => React.useContext(Ctx)

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setState] = React.useState<OfficeLocale>("en")
  React.useEffect(() => { setState(detect()) }, [])
  React.useEffect(() => { document.documentElement.lang = locale }, [locale])
  current = locale
  setMoneyLanguage(locale)
  const value = React.useMemo(
    () => ({
      locale,
      setLocale: (l: OfficeLocale) => {
        try { localStorage.setItem(KEY, l) } catch {}
        setState(l)
      },
    }),
    [locale],
  )
  return (
    <Ctx.Provider value={value}>
      <React.Fragment key={locale}>{children}</React.Fragment>
    </Ctx.Provider>
  )
}
