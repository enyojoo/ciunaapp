"use client"
import * as React from "react"
import { pickSupportedLanguage, setMoneyLanguage } from "@ciuna/shared"
import { LOCALES, LOCALE_LIST, type Locale } from "@/locales"
import { supabase } from "@/lib/supabase"

const KEY = "ciuna.seller.locale"
// Demo mode has a made-up session: never read or write the account language on the real database with it.
const MOCK = process.env.NEXT_PUBLIC_SELLER_MOCK === "1"
type Dict = Record<string, string>
const dicts = LOCALES as unknown as Record<Locale, Dict>

/** The explicit choice, if the person made one (in this browser or saved on their account). */
function stored(): Locale | null {
  try {
    const saved = localStorage.getItem(KEY) as Locale | null
    return saved && LOCALE_LIST.includes(saved) ? saved : null
  } catch { return null }
}

/**
 * The first of the browser's preferred languages that Seller supports (a German-then-Chinese browser gets Chinese, not
 * English). zh-Hans-CN and zh-Hant give zh, pt-BR and pt-PT give pt. Same rule as the app.
 */
function deviceLocale(): Locale {
  const langs = typeof navigator !== "undefined" ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : []
  return pickSupportedLanguage(langs.map((languageTag) => ({ languageTag })), LOCALE_LIST as readonly Locale[], "en")
}

const detect = (): Locale => stored() ?? deviceLocale()

interface Ctx { locale: Locale; setLocale: (l: Locale) => void; t: (key: string, vars?: Record<string, string | number>) => string }
const I18nCtx = React.createContext<Ctx>({ locale: "en", setLocale: () => {}, t: (k) => k })

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = React.useState<Locale>("en")
  React.useEffect(() => { setLocaleState(detect()) }, [])
  // With no explicit choice, Seller follows the browser language, including when it changes while the tab is open.
  React.useEffect(() => {
    const follow = () => { if (!stored()) setLocaleState(deviceLocale()) }
    window.addEventListener("languagechange", follow)
    return () => window.removeEventListener("languagechange", follow)
  }, [])
  // Signed in on a new browser: the language saved on the account applies until a choice is made here.
  React.useEffect(() => {
    let live = true
    const hydrate = async (uid?: string) => {
      if (MOCK || !uid || stored()) return
      const { data } = await supabase.from("users").select("preferred_language").eq("id", uid).maybeSingle()
      const l = data?.preferred_language as Locale | undefined
      if (live && l && LOCALE_LIST.includes(l) && !stored()) setLocaleState(l)
    }
    void supabase.auth.getSession().then(({ data }) => hydrate(data.session?.user.id)).catch(() => null)
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { void hydrate(session?.user.id) })
    return () => { live = false; sub.subscription.unsubscribe() }
  }, [])
  React.useEffect(() => { document.documentElement.lang = locale }, [locale])
  setMoneyLanguage(locale)
  const value = React.useMemo<Ctx>(() => ({
    locale,
    setLocale: (l) => {
      setLocaleState(l)
      try { localStorage.setItem(KEY, l) } catch {}
      if (MOCK) return
      // Saved on the account too, so alerts and emails come in the same language and other browsers follow.
      void supabase.auth.getSession().then(({ data }) => { const uid = data.session?.user.id; if (uid) return supabase.from("users").update({ preferred_language: l }).eq("id", uid) }).catch(() => null)
    },
    // English is the fallback so an untranslated key never shows as a raw id.
    t: (key, vars) => {
      const raw = dicts[locale][key] ?? dicts.en[key] ?? key
      return vars ? raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : raw
    },
  }), [locale])
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>
}
export const useT = () => React.useContext(I18nCtx)
export { LOCALE_LIST }

/** Maps an API error code to a readable message: `errors.<CODE>` in common, else a generic one. */
export function useErrorText() {
  const { t } = useT()
  return (code: string | undefined) => {
    const key = `errors.${code}`
    const msg = t(key)
    return msg === key ? t("errors.generic") : msg
  }
}
