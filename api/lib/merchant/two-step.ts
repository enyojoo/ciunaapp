import type { NextRequest } from "next/server"
import { getAccessTokenFromRequest } from "@/lib/supabase-server-helpers"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "./errors"
import { tableExists } from "./messages"

/**
 * Two-step sign-in (an authenticator app, Supabase MFA). Only call these after the token has been verified
 * (requireAuth does that): the assurance level is read from the token's own claims.
 */
export function tokenAssurance(request: NextRequest): "aal1" | "aal2" {
  try {
    const payload = JSON.parse(Buffer.from(getAccessTokenFromRequest(request)!.split(".")[1], "base64url").toString("utf8"))
    return payload.aal === "aal2" ? "aal2" : "aal1"
  } catch {
    return "aal1"
  }
}

// Every merchant request asks, so "has none" is remembered briefly. "Has one" is always read again.
const without = new Map<string, number>()
const REMEMBER_MS = 30_000

export async function hasAuthenticator(userId: string, now = Date.now()): Promise<boolean> {
  if ((without.get(userId) ?? 0) > now) return false
  const { data, error } = await createServerClient().auth.admin.getUserById(userId)
  if (error) throw new Error(error.message)
  const has = Boolean(data.user?.factors?.some((f) => f.status === "verified"))
  if (!has) without.set(userId, now + REMEMBER_MS)
  return has
}

export async function twoStepRequired(merchantId: string): Promise<boolean> {
  if (!(await tableExists("merchant_security"))) return false
  const { data, error } = await createServerClient().from("merchant_security").select("require_two_step").eq("merchant_id", merchantId).maybeSingle()
  check(error)
  return data?.require_two_step === true
}

/**
 * Refuses a password-only session when the person has an authenticator, or when the business requires one.
 * The first sign-in step alone is then never enough.
 */
export async function assertTwoStep(request: NextRequest, userId: string, merchantId: string): Promise<void> {
  if (tokenAssurance(request) === "aal2") return
  assert(!(await hasAuthenticator(userId)), "TWO_STEP_NEEDED", 403)
  assert(!(await twoStepRequired(merchantId)), "TWO_STEP_REQUIRED", 403)
}
