"use client"
import { guideText, type GuideOverrides } from "@ciuna/shared"
import { api } from "./api"
import { useQuery } from "./query"
import { useT } from "./i18n"

/** Guide text for the current language: Office overrides win, then the built-in text in packages/shared. Never blank: while loading or on error it is the built-in text. */
export function useGuideText() {
  const { locale } = useT()
  const q = useQuery<{ overrides: GuideOverrides }>("carrier-guides", () => api("/api/merchant/carrier-guides"))
  return (key: string) => guideText(locale, key, q.data?.overrides)
}
