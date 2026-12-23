/**
 * Cities and categories as Office keeps them. The built-in lists are used until the API answers, and stay in use if it
 * is older than this feature or cannot be reached.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { RU_CITIES, RU_POPULAR_CITIES, ruCityLabel } from "@ciuna/shared"
import { publicJson } from "@/lib/social-api"

export type PlatformCity = { nameEn: string; nameRu: string; popular: boolean }
export type PlatformCategory = { id: string; names: Record<string, string>; builtIn: boolean }
export type CategoryScope = "food_menu" | "mart_menu" | "food_main" | "mart_main" | "expert_main"
type Categories = Partial<Record<CategoryScope, PlatformCategory[]>>

type State = { cities: PlatformCity[] | null; categories: Categories | null }
let state: State = { cities: null, categories: null }
let loading: Promise<void> | null = null
let fetchedAt = 0
const listeners = new Set<() => void>()
const KEY = "ciuna_platform_lists"
const TTL_MS = 10 * 60_000

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

async function load(): Promise<void> {
  if (!fetchedAt) {
    try {
      const saved = await AsyncStorage.getItem(KEY)
      if (saved) set(JSON.parse(saved) as State)
    } catch {
      /* no saved copy */
    }
  }
  fetchedAt = Date.now()
  const [cities, categories] = await Promise.all([
    publicJson<{ cities?: PlatformCity[] }>("/api/platform/cities").then((r) => r.cities).catch(() => undefined),
    publicJson<{ categories?: Categories }>("/api/platform/categories").then((r) => r.categories).catch(() => undefined),
  ])
  const next: Partial<State> = {}
  if (cities?.length) next.cities = cities
  if (categories) next.categories = categories
  if (next.cities || next.categories) {
    set(next)
    void AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => undefined)
  }
}

function usePlatformState(): State {
  useEffect(() => {
    if (loading || Date.now() - fetchedAt < TTL_MS) return
    loading = load().finally(() => {
      loading = null
    })
  }, [])
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => state,
  )
}

/** Office's categories for a scope, or null while the built-in list applies. An empty answer counts as null. */
export function platformCategories(scope: CategoryScope): PlatformCategory[] | null {
  const list = state.categories?.[scope]
  return list?.length ? list : null
}

/** A category Office added carries its own names; built-in ones use the app's translations. */
export function platformCategoryName(scope: CategoryScope, id: string, lang: string): string | undefined {
  const c = state.categories?.[scope]?.find((x) => x.id === id)
  if (!c || c.builtIn) return undefined
  return c.names[lang.slice(0, 2)] || c.names.en
}

/** Subscribes a screen to the category lists; the returned value changes when they do. */
export function usePlatformCategories() {
  return usePlatformState().categories
}

const BUILT_IN_CITIES: PlatformCity[] = RU_CITIES.map((c) => ({ nameEn: c.en, nameRu: c.ru, popular: RU_POPULAR_CITIES.some((p) => p.en === c.en) }))

export function useCities() {
  const { cities } = usePlatformState()
  return useMemo(() => {
    const list = cities?.length ? cities : BUILT_IN_CITIES
    const ru = new Map(list.map((c) => [c.nameEn, c.nameRu]))
    const label = (name: string, lang: string) => (lang.toLowerCase().startsWith("ru") ? ru.get(name) || ruCityLabel(name, lang) : ruCityLabel(name, lang))
    const fold = (v: string) => v.trim().toLowerCase().replace(/ё/g, "е")
    return {
      all: list.map((c) => c.nameEn),
      popular: list.filter((c) => c.popular).map((c) => c.nameEn),
      label,
      search: (query: string) => list.filter((c) => fold(c.nameEn).includes(fold(query)) || fold(c.nameRu).includes(fold(query))).map((c) => c.nameEn),
    }
  }, [cities])
}
