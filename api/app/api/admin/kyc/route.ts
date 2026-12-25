import { adminRoute, readJson } from "@/lib/merchant/http"
import { MerchantError } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { kycService } from "@/lib/kyc-service"
import { createServerClient } from "@/lib/supabase"
import { documentOf, firstApproval, kycChecks, secondReviewOn } from "@/lib/office/kyc-review"
import { check } from "@/lib/merchant/errors"
import { canTakeOver, claimHolder, loadClaims } from "@/lib/office/claims"

export const dynamic = "force-dynamic"

/** KYC submissions with Bitbanker compliance references (users.read). */
export const GET = adminRoute("users.read", async (req, admin) => {
  const status = req.nextUrl.searchParams.get("status")
  const submissions = await kycService.getAllSubmissions(status || undefined)
  const { data: bitbanker, error } = await createServerClient()
    .from("bitbanker_client_refs")
    .select("user_id, client_id, environment, is_verified_for_sbp, last_form_snapshot, last_form_submitted_at, updated_at")
  if (error) console.error("Error fetching Bitbanker compliance refs:", error)
  const { available, claims } = await loadClaims(createServerClient(), "kyc", submissions.map((s) => s.user_id), admin.id)
  // The checks compare against everyone's documents, whatever the list is filtered to.
  const everyone = status ? await kycService.getAllSubmissions() : submissions
  const ids = [...new Set(submissions.map((s) => s.user_id))]
  const [people, second, firsts] = await Promise.all([
    ids.length ? createServerClient().from("users").select("id, first_name, last_name").in("id", ids) : { data: [] },
    secondReviewOn(createServerClient()),
    submissions.length ? createServerClient().from("kyc_first_approvals").select("submission_id, admin_id, document").in("submission_id", submissions.map((s) => s.id)) : { data: [] },
  ])
  const nameOf = new Map(((people.data || []) as any[]).map((u) => [u.id, [u.first_name, u.last_name].filter(Boolean).join(" ")]))
  const firstOf = new Map(((firsts.data || []) as any[]).map((r) => [r.submission_id, r]))
  const review = Object.fromEntries(submissions.map((s) => {
    const by = firstApproval(firstOf.get(s.id), s)
    return [s.id, { checks: kycChecks(s, nameOf.get(s.user_id) || "", everyone), firstApproved: by !== null, firstByMe: by === admin.id }]
  }))
  return { submissions, bitbanker: bitbanker ?? [], claims, claimsAvailable: available, review, secondReview: second }
})

/** Review a KYC submission (users.manage: compliance, ops, super admin). */
export const PATCH = adminRoute("users.manage", async (req, admin) => {
  const { submissionId, status, rejectionReason } = await readJson(req)
  if (!submissionId || !status || !["in_review", "approved", "rejected"].includes(status)) throw new MerchantError("INVALID_REQUEST", 400)
  const db = createServerClient()
  // A claimed review belongs to its reviewer; a decision also ends the claim.
  const owner = await db.from("kyc_submissions").select("*").eq("id", submissionId).maybeSingle()
  const userId: string | null = (owner.data as any)?.user_id ?? null
  const holder = userId ? await claimHolder(db, "kyc", userId) : null
  if (holder && holder !== admin.id && !canTakeOver(admin.role)) throw new MerchantError("CLAIMED_BY_OTHER", 409)
  if (status === "approved" && owner.data && (await secondReviewOn(db))) {
    const { data: row, error } = await db.from("kyc_first_approvals").select("admin_id, document").eq("submission_id", submissionId).maybeSingle()
    check(error)
    const first = firstApproval(row as any, owner.data as any)
    if (first === null) {
      check((await db.from("kyc_first_approvals").upsert({ submission_id: submissionId, admin_id: admin.id, document: documentOf(owner.data as any), approved_at: new Date().toISOString() })).error)
      // The next reviewer has to be someone else, so the claim is let go.
      if (userId) await db.from("office_claims").delete().eq("entity_type", "kyc").eq("entity_id", userId)
      await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "kyc.first_approval", entityType: "kyc_submission", entityId: String(submissionId) })
      return { submission: owner.data, needsSecond: true }
    }
    if (first === admin.id) throw new MerchantError("NEEDS_OTHER_REVIEWER", 409)
  }
  const submission = await kycService.updateStatus(submissionId, status, admin.id, rejectionReason)
  if (holder && status !== "in_review") await db.from("office_claims").delete().eq("entity_type", "kyc").eq("entity_id", userId!)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "kyc.reviewed", entityType: "kyc_submission", entityId: String(submissionId), details: { status } })
  return { submission }
})
