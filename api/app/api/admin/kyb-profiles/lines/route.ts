import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isMissingSchemaError } from "@/lib/safe-select"

export const dynamic = "force-dynamic"

/** Extra verification for Food or Mart stores (kyb.manage). GET -> { available, rules } */
export const GET = adminRoute("kyb.manage", async () => {
  const { data, error } = await createServerClient().from("kyb_line_requirements").select("*").order("service_line").order("country").order("tier")
  if (isMissingSchemaError(error)) return { available: false, rules: [] }
  check(error)
  return { available: true, rules: data || [] }
})

/**
 * PUT { country: "*"|"RU", service_line: "food"|"mart", tier: 1|2, requirements: { fields: [], documents: [] }, active }
 * -> { rule }. Switching a rule on applies it only to stores that sign up from that moment.
 */
export const PUT = adminRoute("kyb.manage", async (req, admin) => {
  const b = await readJson(req)
  const country = String(b.country || "").toUpperCase()
  assert(country === "*" || /^[A-Z]{2}$/.test(country), "COUNTRY_INVALID")
  assert(["food", "mart"].includes(b.service_line), "SERVICE_LINE_REQUIRED")
  const tier = Number(b.tier)
  assert([1, 2].includes(tier), "TIER_INVALID")
  const r = b.requirements
  assert(r && Array.isArray(r.fields) && Array.isArray(r.documents), "REQUIREMENTS_INVALID")
  const db = createServerClient()
  const key = { country, service_line: b.service_line, tier }
  const before = await db.from("kyb_line_requirements").select("*").match(key).maybeSingle()
  assert(!isMissingSchemaError(before.error), "FEATURE_NOT_ENABLED", 503)
  check(before.error)
  const active = b.active === true
  const now = new Date().toISOString()
  const switchedOn = active && !(before.data as { active?: boolean } | null)?.active
  const row = { ...key, requirements: r, active, updated_at: now, ...(switchedOn ? { applies_from: now } : {}) }
  const { data, error } = await db.from("kyb_line_requirements").upsert(row, { onConflict: "country,service_line,tier" }).select("*").single()
  check(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "kyb_line_requirements.saved", entityType: "kyb_line_requirements", entityId: data!.id, details: { before: before.data, after: row } })
  return { rule: data }
})
