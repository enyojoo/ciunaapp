import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { CATEGORY_SCOPES, loadCategories } from "@/lib/platform-lists"
import { categoryId, categoryNames, listError, scopeOf } from "@/lib/office/lists"

export const dynamic = "force-dynamic"

/** Every category including retired (catalog.manage). -> { managed, categories: { <scope>: [...] } } */
export const GET = adminRoute("catalog.manage", async () => {
  const db = createServerClient()
  const lists = await Promise.all(CATEGORY_SCOPES.map((s) => loadCategories(s, db)))
  return { managed: lists.every((l) => l.managed), categories: Object.fromEntries(CATEGORY_SCOPES.map((s, i) => [s, lists[i]!.categories])) }
})

/** Add a category: { scope, names: { en, ru?, ... }, id?, sort? } -> { category } */
export const POST = adminRoute("catalog.manage", async (req, admin) => {
  const b = await readJson(req)
  const scope = scopeOf(b.scope)
  const names = categoryNames(b.names)
  const row = { scope, id: categoryId(scope, b.id, names.en!), names, sort: Number.isInteger(b.sort) ? b.sort : 1000 }
  const { data, error } = await createServerClient().from("platform_categories").insert(row).select("*").single()
  listError(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "category.added", entityType: "platform_category", details: { after: data } })
  return { category: data }
})

/** Rename, reorder, retire ({ active: false }) or restore: { scope, id, names?, active?, sort? }. Ids never change. */
export const PATCH = adminRoute("catalog.manage", async (req, admin) => {
  const b = await readJson(req)
  const scope = scopeOf(b.scope)
  const id = String(b.id ?? "")
  const patch: Record<string, unknown> = {}
  if ("names" in b) patch.names = categoryNames(b.names)
  if (typeof b.active === "boolean") patch.active = b.active
  if (Number.isInteger(b.sort)) patch.sort = b.sort
  assert(Object.keys(patch).length, "INVALID_REQUEST", 400)
  const db = createServerClient()
  const before = await db.from("platform_categories").select("*").eq("scope", scope).eq("id", id).maybeSingle()
  listError(before.error)
  assert(before.data, "CATEGORY_NOT_FOUND", 404)
  if (patch.active === false) {
    const others = await db.from("platform_categories").select("id").eq("scope", scope).eq("active", true).neq("id", id)
    listError(others.error)
    assert(others.data?.length, "LAST_CATEGORY", 409)
  }
  const { data, error } = await db.from("platform_categories").update({ ...patch, updated_at: new Date().toISOString() }).eq("scope", scope).eq("id", id).select("*").single()
  listError(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "category.updated", entityType: "platform_category", details: { before: before.data, after: data } })
  return { category: data }
})
