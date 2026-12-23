import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isMissingSchemaError } from "@/lib/safe-select"
import { makerCheckerEnabled, MAKER_CHECKER_KEY } from "@/lib/office/changes"

export const dynamic = "force-dynamic"

/** The second-approval setting (super admin). GET -> { enabled } ; PUT { enabled: boolean } -> { enabled } */
export const GET = adminRoute("roles.manage", async () => ({ enabled: await makerCheckerEnabled() }))

export const PUT = adminRoute("roles.manage", async (req, admin) => {
  const { enabled } = await readJson(req)
  assert(typeof enabled === "boolean", "INVALID_REQUEST")
  const db = createServerClient()
  if (enabled) {
    const table = await db.from("office_change_requests").select("id").limit(1)
    assert(!isMissingSchemaError(table.error), "FEATURE_NOT_ENABLED", 503)
    check(table.error)
  }
  check((await db.from("marketplace_settings").upsert({ key: MAKER_CHECKER_KEY, value: { enabled }, updated_at: new Date().toISOString() })).error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "maker_checker.changed", entityType: "marketplace_settings", entityId: MAKER_CHECKER_KEY, details: { enabled } })
  return { enabled }
})
