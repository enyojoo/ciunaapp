import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { buildReviewNote, isMissingSchema, isUuid } from "@/lib/merchant/office"
import { loadReasons } from "@/lib/merchant/office-data"

/**
 * Approve or reject an expert service. Same body as the product decision:
 * { action: "approve" } | { action: "reject", template_key, message? }
 * Rejecting also unpublishes the service. -> { review_status, review_note }
 */
export const POST = adminRoute("listings.review", async (req, admin, params) => {
  assert(isUuid(params.serviceId), "LISTING_NOT_FOUND", 404)
  const body = await readJson(req)
  const action = body.action
  assert(action === "approve" || action === "reject", "INVALID_ACTION")
  const db = createServerClient()

  const found = await db.from("expert_services").select("id,title,review_status,expert_profile_id,is_published").eq("id", params.serviceId).maybeSingle()
  check(found.error)
  const service: any = found.data
  assert(service, "LISTING_NOT_FOUND", 404)
  const from: string[] = action === "approve" ? ["pending", "rejected"] : ["pending", "approved"]
  assert(from.includes(service.review_status), "LISTING_NOT_IN_REVIEW", 409, { review_status: service.review_status })

  let note: string | null = null
  let reasonKey: string | null = null
  if (action === "reject") {
    const template = (await loadReasons(db)).find((t) => t.key === String(body.template_key || ""))
    assert(template, "REASON_TEMPLATE_REQUIRED", 422)
    note = buildReviewNote(template, body.message)
    reasonKey = template.key
  }
  const reviewStatus = action === "approve" ? "approved" : "rejected"
  const now = new Date().toISOString()
  const base: Record<string, unknown> = { review_status: reviewStatus, review_note: note, updated_at: now, ...(action === "reject" ? { is_published: false } : {}) }
  const run = (patch: Record<string, unknown>) =>
    db.from("expert_services").update(patch).eq("id", service.id).eq("review_status", service.review_status).select("id").maybeSingle()
  let upd: any = await run({ ...base, reviewed_by: admin.id, reviewed_at: now, review_reason_key: reasonKey })
  // The reviewer columns come with listing-review-gate.sql; the decision itself does not depend on them.
  if (upd.error && isMissingSchema(upd.error)) upd = await run(base)
  check(upd.error)
  assert(upd.data, "LISTING_NOT_IN_REVIEW", 409)

  const profile = await db.from("expert_profiles").select("merchant_id").eq("id", service.expert_profile_id).maybeSingle()
  const merchantId: string | null = (profile.data as any)?.merchant_id ?? null
  if (merchantId) {
    const n = await db.rpc("seller_notify", {
      p_merchant: merchantId, p_kind: "listing_review",
      p_payload: { status: reviewStatus, title: service.title, note, serviceId: service.id },
      p_dedupe: `listing_review:${service.id}:${reviewStatus}:${now}`,
    })
    if (n.error && !isMissingSchema(n.error)) console.error("service review alert failed", n.error.message)
  }
  await audit({
    actorKind: "admin", actorId: admin.id, actorRole: admin.role, merchantId,
    action: `expert_service.${reviewStatus}`, entityType: "expert_service", entityId: service.id, details: { title: service.title, template_key: reasonKey, note },
  })
  return { review_status: reviewStatus, review_note: note }
})
