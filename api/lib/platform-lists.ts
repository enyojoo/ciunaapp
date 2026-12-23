/**
 * Office-managed cities and categories. Until cities-categories.sql has run (or while a list is empty) the built-in
 * lists are used, so nothing changes by deploying the API first.
 */
import { EXPERT_MAIN_CATEGORIES, HUB_PRODUCT_MAIN_CATEGORIES, normalizeRuCity, RU_CITIES, RU_POPULAR_CITIES } from "@ciuna/shared"
import { createServerClient } from "@/lib/supabase"

export const CATEGORY_SCOPES = ["food_menu", "mart_menu", "food_main", "mart_main", "expert_main"] as const
export type CategoryScope = (typeof CATEGORY_SCOPES)[number]

export interface City { id: string | null; nameEn: string; nameRu: string; active: boolean; popular: boolean; sort: number }
export interface Category { scope: CategoryScope; id: string; names: Record<string, string>; active: boolean; sort: number; builtIn: boolean }

const MENU = { food_menu: ["Meals", "Snacks", "Drinks", "Other"], mart_menu: ["Groceries", "Household", "Electronics", "Other"] }

export function builtInCategories(scope: CategoryScope): Category[] {
  const list: { id: string; label: string }[] =
    scope === "food_menu" || scope === "mart_menu"
      ? MENU[scope].map((v) => ({ id: v, label: v }))
      : scope === "expert_main"
        ? [...EXPERT_MAIN_CATEGORIES]
        : [...HUB_PRODUCT_MAIN_CATEGORIES[scope === "food_main" ? "food" : "mart"]]
  return list.map((c, i) => ({ scope, id: c.id, names: { en: c.label }, active: true, sort: i, builtIn: true }))
}

export const builtInCities = (): City[] =>
  RU_CITIES.map((c, i) => ({ id: null, nameEn: c.en, nameRu: c.ru, active: true, popular: RU_POPULAR_CITIES.some((p) => p.en === c.en), sort: i }))

/** `managed` is false while the built-in list is in use. */
export async function loadCities(db: any = createServerClient()): Promise<{ cities: City[]; managed: boolean }> {
  const { data, error } = await db.from("platform_cities").select("id,name_en,name_ru,active,popular,sort").order("sort", { ascending: true }).order("name_en", { ascending: true })
  if (error || !data?.length) {
    if (error && !["42P01", "PGRST205"].includes(error.code)) console.error("cities", error.message)
    return { cities: builtInCities(), managed: false }
  }
  return {
    managed: true,
    cities: (data as any[]).map((r) => ({ id: r.id, nameEn: r.name_en, nameRu: r.name_ru || r.name_en, active: r.active, popular: r.popular, sort: r.sort })),
  }
}

export async function loadCategories(scope: CategoryScope, db: any = createServerClient()): Promise<{ categories: Category[]; managed: boolean }> {
  const { data, error } = await db.from("platform_categories").select("scope,id,names,active,sort").eq("scope", scope).order("sort", { ascending: true }).order("id", { ascending: true })
  if (error || !data?.length) {
    if (error && !["42P01", "PGRST205"].includes(error.code)) console.error("categories", error.message)
    return { categories: builtInCategories(scope), managed: false }
  }
  const seeded = new Set(builtInCategories(scope).map((c) => c.id))
  return { managed: true, categories: (data as any[]).map((r) => ({ scope, id: r.id, names: r.names || {}, active: r.active, sort: r.sort, builtIn: seeded.has(r.id) })) }
}

/** Ids of a scope: the ones that can be newly chosen (`active`), and every known one (`all`), which existing items keep. */
export async function categoryIds(scope: CategoryScope, db: any = createServerClient()) {
  const { categories } = await loadCategories(scope, db)
  return { active: categories.filter((c) => c.active).map((c) => c.id), all: categories.map((c) => c.id) }
}

const fold = (v: string) => (normalizeRuCity(v) ?? v).trim().toLowerCase().replace(/ё/g, "е")

/** True when Office has paused the city, in any spelling we know. */
export function cityPaused(city: string | null | undefined, cities: City[]): boolean {
  const key = fold(String(city || ""))
  return !!key && cities.some((c) => !c.active && (fold(c.nameEn) === key || fold(c.nameRu) === key))
}
