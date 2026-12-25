import { isMissingSchemaError } from "@/lib/safe-select"
import { check } from "@/lib/merchant/errors"
import type { KYCSubmission } from "@/lib/kyc-service"

export const KYC_SECOND_REVIEW_KEY = "kyc_second_review"

/** Does approving a document need two people? Off until compliance switches it on. */
export async function secondReviewOn(db: any): Promise<boolean> {
  const { data, error } = await db.from("marketplace_settings").select("value").eq("key", KYC_SECOND_REVIEW_KEY).maybeSingle()
  if (error && isMissingSchemaError(error)) return false
  check(error)
  return data?.value?.enabled === true
}

export const documentOf = (s: Pick<KYCSubmission, "type" | "id_document_url" | "address_document_url">) => (s.type === "identity" ? s.id_document_url : s.address_document_url) ?? null

/** Who approved first, or null when nobody has or the customer has sent another file since. */
export function firstApproval(row: { admin_id: string; document: string | null } | null | undefined, submission: Parameters<typeof documentOf>[0]): string | null {
  return row && row.document === documentOf(submission) ? row.admin_id : null
}

export type KycCheck = { key: "adult" | "name_match" | "duplicate"; result: "pass" | "review" }

const words = (v: string) => v.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)
const latin = (list: string[]) => list.every((w) => /^[a-z]+$/.test(w))

/**
 * Checks on what Ciuna already holds: age, name against the profile, and the same person on another account. They point a
 * reviewer at something; they never decide. A check that cannot be made is left out.
 */
export function kycChecks(submission: KYCSubmission, profileName: string, others: KYCSubmission[], now = new Date()): KycCheck[] {
  if (submission.type !== "identity") return []
  const out: KycCheck[] = []
  const born = submission.date_of_birth ? new Date(submission.date_of_birth) : null
  if (born && !Number.isNaN(born.getTime())) {
    const eighteen = new Date(Date.UTC(born.getUTCFullYear() + 18, born.getUTCMonth(), born.getUTCDate()))
    out.push({ key: "adult", result: eighteen <= now ? "pass" : "review" })
  }
  const onDocument = words(submission.full_name || "")
  const onProfile = words(profileName)
  // A Cyrillic document and a Latin profile cannot be compared letter by letter.
  if (onDocument.length && onProfile.length && latin(onDocument) === latin(onProfile)) {
    out.push({ key: "name_match", result: onProfile.every((w) => onDocument.includes(w)) ? "pass" : "review" })
  }
  if (onDocument.length && born) {
    const id = [...onDocument].sort().join(" ")
    const same = others.some((o) => o.user_id !== submission.user_id && o.type === "identity" && o.date_of_birth?.slice(0, 10) === submission.date_of_birth?.slice(0, 10) && words(o.full_name || "").sort().join(" ") === id)
    out.push({ key: "duplicate", result: same ? "review" : "pass" })
  }
  return out
}
