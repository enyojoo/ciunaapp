import type { SupabaseClient } from "@supabase/supabase-js"
import { isBitbankerSendVerificationGateEnabled } from "@ciuna/shared"
import { bitbankerEnvironment, isBitbankerConfigured } from "./config"
import { getPartnerClient, readVerifiedForSbp } from "./partner-clients"
import { kycReasonsFrom, type KycReason } from "./kyc-reasons"
import { applyPartnerClientSnapshot, getOrCreateClientRef, isUserVerifiedForSbp } from "./db"

export type EligibilityStatus =
  | "unconfigured"
  | "not_started"
  | "checking"
  | "verified"
  | "not_verified"
  | "unavailable"

export async function getEligibilityForUser(
  admin: SupabaseClient,
  userId: string,
  options?: { refresh?: boolean },
): Promise<{
  status: EligibilityStatus
  isVerifiedForSbp: boolean
  clientId: string | null
  reasons: KycReason[]
}> {
  if (!isBitbankerConfigured()) {
    return { status: "unconfigured", isVerifiedForSbp: false, clientId: null, reasons: [] }
  }

  const ref = await getOrCreateClientRef(admin, userId)

  const pullPartnerSnapshot = async (): Promise<boolean> => {
    try {
      const remote = await getPartnerClient(ref.client_id)
      await applyPartnerClientSnapshot(admin, userId, ref.client_id, remote)
      return readVerifiedForSbp(remote)
    } catch {
      return false
    }
  }

  if (options?.refresh) {
    const ok = await pullPartnerSnapshot()
    if (!ok && !ref.is_verified_for_sbp) {
      return {
        status: "unavailable",
        isVerifiedForSbp: ref.is_verified_for_sbp,
        clientId: ref.client_id,
        reasons: [],
      }
    }
  } else if (!ref.is_verified_for_sbp) {
    /** Partner may have verified async (IDX / webhook lag); avoid blocking send on stale local flags. */
    await pullPartnerSnapshot()
  }

  const verified = await isUserVerifiedForSbp(admin, userId)

  if (verified) {
    return { status: "verified", isVerifiedForSbp: true, clientId: ref.client_id, reasons: [] }
  }

  const { data: snap } = await admin.from("bitbanker_client_refs").select("provider_snapshot").eq("user_id", userId).eq("environment", bitbankerEnvironment()).maybeSingle()
  const reasons = kycReasonsFrom(snap?.provider_snapshot)
  if (reasons.length) return { status: "not_verified", isVerifiedForSbp: false, clientId: ref.client_id, reasons }

  const { data: attempt } = await admin
    .from("bitbanker_verification_attempts")
    .select("status")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (attempt?.status === "pending" || attempt?.status === "submitted") {
    return { status: "checking", isVerifiedForSbp: false, clientId: ref.client_id, reasons: [] }
  }

  if (attempt?.status === "failed") {
    return { status: "not_verified", isVerifiedForSbp: false, clientId: ref.client_id, reasons: [] }
  }

  return { status: "not_started", isVerifiedForSbp: false, clientId: ref.client_id, reasons: [] }
}

export async function requireBitbankerEligible(admin: SupabaseClient, userId: string): Promise<void> {
  if (!isBitbankerSendVerificationGateEnabled()) return
  const { isVerifiedForSbp, status } = await getEligibilityForUser(admin, userId, { refresh: true })
  if (!isVerifiedForSbp) {
    const err = new Error("Account verification required for send")
    ;(err as Error & { code: string; status: number }).code = "bitbanker_not_verified"
    ;(err as Error & { status: number }).status = 403
    ;(err as Error & { eligibilityStatus: string }).eligibilityStatus = status
    throw err
  }
}
