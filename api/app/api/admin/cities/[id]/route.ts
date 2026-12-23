import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert } from "@/lib/merchant/errors"
import { isUuid } from "@/lib/merchant/office"
import { audit } from "@/lib/merchant/audit"
import { cityColumns, listError } from "@/lib/office/lists"

export const dynamic = "force-dynamic"

/** Pause ({ active: false }), resume or rename a city (catalog.manage). -> { city } */
export const PATCH = adminRoute("catalog.manage", async (req, admin, params) => {
  assert(isUuid(params.id), "CITY_NOT_FOUND", 404)
  const patch = cityColumns(await readJson(req), true)
  assert(Object.keys(patch).length, "INVALID_REQUEST", 400)
  const db = createServerClient()
  const before = await db.from("platform_cities").select("*").eq("id", params.id).maybeSingle()
  listError(before.error)
  assert(before.data, "CITY_NOT_FOUND", 404)
  const { data, error } = await db.from("platform_cities").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", params.id).select("*").single()
  listError(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "city.updated", entityType: "platform_city", entityId: params.id, details: { before: before.data, after: data } })
  return { city: data }
})
