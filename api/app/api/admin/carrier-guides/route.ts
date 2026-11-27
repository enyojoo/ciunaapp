import { adminRoute, readJson } from "@/lib/merchant/http"
import { applyGuidePatch, GUIDE_KEYS, GUIDE_LANGS } from "@ciuna/shared"
import { assert } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { loadGuideOverrides, saveGuideOverrides } from "@/lib/marketplace/carrier-guide-store"

export const GET = adminRoute("catalog.manage", async () => ({ overrides: await loadGuideOverrides(), languages: GUIDE_LANGS, keys: GUIDE_KEYS }))

/** Body: {patch: {<lang>: {<key>: "text" | null}}}. A text sets or replaces one override; null or empty clears it. All or nothing. */
export const PUT = adminRoute("catalog.manage", async (req, admin) => {
  const body = await readJson(req)
  const current = await loadGuideOverrides()
  const result = applyGuidePatch(current, body.patch)
  assert(result.ok, result.ok ? "" : result.error, 422)
  await saveGuideOverrides(result.value)
  const touched = Object.fromEntries(Object.entries(body.patch as Record<string, Record<string, unknown>>).map(([lang, texts]) => [lang, Object.keys(texts)]))
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "carrier_guides.updated", entityType: "marketplace_settings", entityId: "carrier_guides", details: { touched, before: current } })
  return { overrides: result.value }
})
