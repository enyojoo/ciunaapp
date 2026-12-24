/**
 * Staff two-step sign-in (an authenticator app, Supabase MFA). The token must already be verified: the assurance level
 * is read from its own claims, and `factors` comes from the verified user.
 */
export function needsSecondStep(user: { factors?: { status?: string }[] | null }, token: string): boolean {
  if (!user.factors?.some((f) => f.status === "verified")) return false
  try {
    return JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString("utf8")).aal !== "aal2"
  } catch {
    return true
  }
}
