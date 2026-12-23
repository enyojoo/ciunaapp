import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { audit } from "@/lib/merchant/audit"
import { loadCities } from "@/lib/platform-lists"
import { cityColumns, listError } from "@/lib/office/lists"

export const dynamic = "force-dynamic"

/** All cities including paused (catalog.manage). `managed` false = built-in list, editing needs cities-categories.sql. */
export const GET = adminRoute("catalog.manage", async () => loadCities())

/** Add a city: { nameEn, nameRu?, popular?, active?, sort? } -> { city } */
export const POST = adminRoute("catalog.manage", async (req, admin) => {
  const row = cityColumns(await readJson(req))
  const { data, error } = await createServerClient().from("platform_cities").insert({ sort: 1000, ...row }).select("*").single()
  listError(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "city.added", entityType: "platform_city", entityId: data!.id, details: { after: data } })
  return { city: data }
})
