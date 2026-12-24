import { adminRoute, readJson } from "@/lib/merchant/http"
import { MerchantError } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { kycService } from "@/lib/kyc-service"
import { createServerClient } from "@/lib/supabase"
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
  return { submissions, bitbanker: bitbanker ?? [], claims, claimsAvailable: available }
})

/** Review a KYC submission (users.manage: compliance, ops, super admin). */
export const PATCH = adminRoute("users.manage", async (req, admin) => {
  const { submissionId, status, rejectionReason } = await readJson(req)
  if (!submissionId || !status || !["in_review", "approved", "rejected"].includes(status)) throw new MerchantError("INVALID_REQUEST", 400)
  const db = createServerClient()
  // A claimed review belongs to its reviewer; a decision also ends the claim.
  const owner = await db.from("kyc_submissions").select("user_id").eq("id", submissionId).maybeSingle()
  const userId: string | null = (owner.data as any)?.user_id ?? null
  const holder = userId ? await claimHolder(db, "kyc", userId) : null
  if (holder && holder !== admin.id && !canTakeOver(admin.role)) throw new MerchantError("CLAIMED_BY_OTHER", 409)
  const submission = await kycService.updateStatus(submissionId, status, admin.id, rejectionReason)
  if (holder && status !== "in_review") await db.from("office_claims").delete().eq("entity_type", "kyc").eq("entity_id", userId!)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "kyc.reviewed", entityType: "kyc_submission", entityId: String(submissionId), details: { status } })
  return { submission }
})
