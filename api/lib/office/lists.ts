/** Validation for Office edits of cities and categories. */
import { assert, check, MerchantError } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"
import { CATEGORY_SCOPES, type CategoryScope } from "@/lib/platform-lists"
import { SUPPORTED_LANGUAGES } from "@/lib/merchant/status"

export function listError(error: { code?: string; message?: string } | null) {
  if (!error) return
  if (isMissingSchemaError(error)) throw new MerchantError("FEATURE_NOT_ENABLED", 503)
  if (error.code === "23505") throw new MerchantError("ALREADY_EXISTS", 409)
  check(error as never)
}

const cityName = (v: unknown) => {
  const s = String(v ?? "").trim().replace(/\s+/g, " ")
  assert(s.length >= 2 && s.length <= 60, "CITY_NAME_INVALID", 400)
  return s
}
const sortOf = (v: unknown) => {
  const n = Number(v)
  assert(Number.isInteger(n) && n >= 0 && n < 100000, "SORT_INVALID", 400)
  return n
}

export function cityColumns(body: Record<string, any>, partial = false) {
  const out: Record<string, unknown> = {}
  if (!partial || "nameEn" in body) out.name_en = cityName(body.nameEn)
  if (!partial || "nameRu" in body) out.name_ru = cityName(body.nameRu ?? body.nameEn)
  if (typeof body.active === "boolean") out.active = body.active
  if (typeof body.popular === "boolean") out.popular = body.popular
  if ("sort" in body) out.sort = sortOf(body.sort)
  return out
}

export function scopeOf(v: unknown): CategoryScope {
  assert((CATEGORY_SCOPES as readonly string[]).includes(String(v)), "SCOPE_INVALID", 400)
  return v as CategoryScope
}

export function categoryNames(input: unknown) {
  assert(input && typeof input === "object" && !Array.isArray(input), "CATEGORY_NAME_REQUIRED", 400)
  const names: Record<string, string> = {}
  for (const [lang, value] of Object.entries(input as Record<string, unknown>)) {
    const s = String(value ?? "").trim()
    if (!(SUPPORTED_LANGUAGES as readonly string[]).includes(lang) || !s) continue
    assert(s.length <= 60, "CATEGORY_NAME_INVALID", 400)
    names[lang] = s
  }
  assert(names.en, "CATEGORY_NAME_REQUIRED", 400)
  return names
}

/** Menu categories are stored on products as their English name; the others as short ids. */
export function categoryId(scope: CategoryScope, given: unknown, nameEn: string) {
  const menu = scope === "food_menu" || scope === "mart_menu"
  const id = String(given ?? "").trim() || (menu ? nameEn : nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""))
  assert(id.length >= 1 && id.length <= 40 && (menu || /^[a-z0-9-]+$/.test(id)), "CATEGORY_ID_INVALID", 400)
  return id
}
