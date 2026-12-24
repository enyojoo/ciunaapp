import { useEffect, useState } from "react"
import { supabase } from "./supabase"

/** True when the account has an authenticator (set up in Seller or Office) and this session has not entered its code. */
export async function needsCode(): Promise<boolean> {
  try {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    return data?.nextLevel === "aal2" && data.currentLevel !== "aal2"
  } catch {
    return false
  }
}

export async function verifyAuthenticatorCode(code: string): Promise<boolean> {
  const { data, error } = await supabase.auth.mfa.listFactors()
  const factor = data?.totp.find((f) => f.status === "verified")
  if (error || !factor) return false
  return !(await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code })).error
}

/** Null until known. Checked again whenever the signed-in user changes. */
export function useNeedsCode(userId: string | undefined): boolean | null {
  const [state, setState] = useState<{ id: string; needs: boolean } | null>(null)
  useEffect(() => {
    if (!userId) return
    let live = true
    void needsCode().then((needs) => live && setState({ id: userId, needs }))
    return () => {
      live = false
    }
  }, [userId])
  return userId && state?.id === userId ? state.needs : null
}
