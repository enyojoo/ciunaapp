import { supabase } from "./supabase"

/** Two-step sign-in with an authenticator app (Supabase MFA, TOTP). The same approach as Seller. */

/** True when this session got in with a password only but the account has an authenticator. */
export async function needsCode(): Promise<boolean> {
  try {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    return data?.nextLevel === "aal2" && data.currentLevel !== "aal2"
  } catch {
    return false
  }
}

export async function verifiedFactorId(): Promise<string | null> {
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw error
  return data.totp.find((f) => f.status === "verified")?.id ?? null
}

/** Checks a code against the factor; on success the session is upgraded. */
export async function verifyCode(factorId: string, code: string): Promise<boolean> {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\D/g, "") })
  return !error
}

/** Starts setting up an authenticator. Leftovers from an abandoned setup are removed first. */
export async function startEnrolment(): Promise<{ factorId: string; qr: string; secret: string }> {
  const { data: list, error: listError } = await supabase.auth.mfa.listFactors()
  if (listError) throw listError
  for (const f of list.all.filter((x) => x.status !== "verified")) await supabase.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Ciuna Office ${Date.now()}` })
  if (error) throw error
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret }
}

export async function removeFactor(factorId: string): Promise<boolean> {
  const { error } = await supabase.auth.mfa.unenroll({ factorId })
  return !error
}
