import { adminRoute, readJson } from "@/lib/merchant/http"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isMissingSchemaError } from "@/lib/safe-select"
import { createServerClient } from "@/lib/supabase"
import { cleanRuleParams, isRuleKey } from "@/lib/office/compliance"
import { KYC_SECOND_REVIEW_KEY, secondReviewOn } from "@/lib/office/kyc-review"

export const dynamic = "force-dynamic"

export const GET = adminRoute("users.read", async () => {
  const db = createServerClient()
  const { data, error } = await db.from("compliance_rules").select("*").order("key")
  if (error && isMissingSchemaError(error)) return { available: false, rules: [], secondReview: false }
  check(error)
  return { available: true, rules: data || [], secondReview: await secondReviewOn(db) }
})

/** Body: { key, enabled, params } for a rule, or { secondReview: boolean } for the identity second reviewer. */
export const PUT = adminRoute("compliance.manage", async (req, admin) => {
  const body = await readJson(req)
  const db = createServerClient()
  if (typeof body.secondReview === "boolean") {
    const before = await secondReviewOn(db)
    check((await db.from("marketplace_settings").upsert({ key: KYC_SECOND_REVIEW_KEY, value: { enabled: body.secondReview }, updated_at: new Date().toISOString() })).error)
    await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "compliance.second_review_changed", entityType: "compliance_rule", entityId: "second_review", details: { before, after: body.secondReview } })
    return { ok: true }
  }
  const key = String(body.key || "")
  assert(isRuleKey(key), "NOT_FOUND", 404)
  const before = await db.from("compliance_rules").select("enabled, params").eq("key", key).maybeSingle()
  check(before.error)
  const after = { enabled: body.enabled === true, params: cleanRuleParams(key, body.params || {}) }
  check((await db.from("compliance_rules").upsert({ key, ...after, updated_by: admin.id, updated_at: new Date().toISOString() })).error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "compliance.rule_changed", entityType: "compliance_rule", entityId: key, details: { before: before.data, after } })
  return { ok: true }
})
