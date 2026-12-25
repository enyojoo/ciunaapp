import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { FiltersSheetControl, type FilterGroup } from "@/components/filters-sheet"
import { expertMainCategory, mainCategories, mainCategoryTitle, serviceMainCategory } from "@/lib/expert-category"
import { languageName } from "@/lib/language-name"
import { usePlatformCategories } from "@/lib/platform-lists"
import type { ExpertCatalogService, ExpertProfile } from "@/lib/types"

/** Empty string means "not filtered". */
export type ExpertFilters = { need: string; how: string; language: string; sort: string }
export const NO_EXPERT_FILTERS: ExpertFilters = { need: "", how: "", language: "", sort: "" }

/** Filters handed over in the address, so "All services" opens with what was chosen on the Experts home. */
export function expertFiltersFromParams(p: Partial<Record<keyof ExpertFilters, string | string[]>>): ExpertFilters {
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "")
  return { need: one(p.need), how: one(p.how), language: one(p.language), sort: one(p.sort) }
}

export function expertFilterParams(f: ExpertFilters): Record<string, string> {
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v))
}

const meets = (s: ExpertCatalogService, how: string) => !how || s.fulfillment_type === "both" || (s.fulfillment_type || "online") === how

/** The experts and services that match. An expert matches "how you meet" through what they offer. */
export function applyExpertFilters(profiles: ExpertProfile[], services: ExpertCatalogService[], f: ExpertFilters) {
  const byId = new Map(profiles.map((p) => [p.id, p]))
  const speaks = (id: string) => !f.language || (byId.get(id)?.languages ?? []).includes(f.language)
  const rating = (id: string) => Number(byId.get(id)?.rating_avg || 0)
  let ex = profiles
    .filter((p) => !f.need || expertMainCategory(p) === f.need)
    .filter((p) => speaks(p.id))
    .filter((p) => !f.how || services.some((s) => s.expert.id === p.id && meets(s, f.how)))
  let sv = services.filter((s) => (!f.need || serviceMainCategory(s) === f.need) && meets(s, f.how) && speaks(s.expert.id))
  if (f.sort === "rating") {
    ex = [...ex].sort((a, b) => rating(b.id) - rating(a.id))
    sv = [...sv].sort((a, b) => rating(b.expert.id) - rating(a.expert.id))
  }
  return { profiles: ex, services: sv }
}

/** Filters for the Experts home and its two lists. `count` says what the list on that screen would show. */
export function ExpertFiltersControl({
  profiles,
  services,
  value,
  onChange,
  count,
}: {
  profiles: ExpertProfile[]
  services: ExpertCatalogService[]
  value: ExpertFilters
  onChange: (f: ExpertFilters) => void
  count: "all" | "experts" | "services"
}) {
  const { t, i18n } = useTranslation("app")
  const lists = usePlatformCategories()
  const groups = useMemo<FilterGroup[]>(() => {
    const any = { id: "", label: t("hub.filters.any", { defaultValue: "Any" }) }
    const present = new Set<string>([...profiles.map(expertMainCategory), ...services.map(serviceMainCategory)])
    const needs = mainCategories().filter((c) => present.has(c.id))
    const languages = [...new Set(profiles.flatMap((p) => p.languages ?? []))].sort()
    return [
      ...(needs.length > 1 ? [{ key: "need", label: t("experts.discover.needHeading", { defaultValue: "What do you need?" }), options: [any, ...needs.map((c) => ({ id: c.id as string, label: mainCategoryTitle(t, c.id, i18n.language) }))] }] : []),
      {
        key: "how",
        label: t("experts.filters.how", { defaultValue: "How you meet" }),
        options: [any, { id: "online", label: t("hub.filterOnline", { defaultValue: "Online" }) }, { id: "in_person", label: t("hub.filterInPerson", { defaultValue: "In person" }) }],
      },
      ...(languages.length > 1 ? [{ key: "language", label: t("experts.filters.language", { defaultValue: "Language" }), options: [any, ...languages.map((l) => ({ id: l, label: languageName(l, i18n.language) }))] }] : []),
      {
        key: "sort",
        label: t("hub.filters.sort", { defaultValue: "Sort" }),
        options: [{ id: "", label: t("hub.filters.recommended", { defaultValue: "Recommended" }) }, { id: "rating", label: t("hub.filters.rating", { defaultValue: "Top rated" }) }],
      },
    ]
    // `lists`: Office can rename or add categories while the screen is open.
  }, [profiles, services, t, i18n.language, lists])
  return (
    <FiltersSheetControl
      groups={groups}
      value={value}
      none={NO_EXPERT_FILTERS}
      onChange={onChange}
      showLabel={(draft) => {
        const r = applyExpertFilters(profiles, services, draft)
        const n = count === "experts" ? r.profiles.length : count === "services" ? r.services.length : r.profiles.length + r.services.length
        return t("hub.filters.showResults", { count: n, defaultValue: "Show results ({{count}})" })
      }}
    />
  )
}
