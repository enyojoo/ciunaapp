/**
 * Change of sign-in email. The auth provider sends the confirmation and only switches the address once the customer
 * confirms; we record the request (for Office) and copy the confirmed address to the profile.
 */
import { createServerClient } from "@/lib/supabase"
import { assert, check, MerchantError } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function parseNewEmail(value: unknown, current: string): string {
  const email = String(value ?? "").trim().toLowerCase()
  assert(email.length <= 254 && EMAIL.test(email), "EMAIL_INVALID", 400)
  assert(email !== current.trim().toLowerCase(), "EMAIL_UNCHANGED", 400)
  return email
}

/** The auth provider's own change-email call, made with the customer's token so its confirmation rules apply. */
export async function requestAuthEmailChange(token: string, email: string, redirectTo: string, fetcher: typeof fetch = fetch) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  assert(url && key, "EMAIL_CHANGE_UNAVAILABLE", 503)
  const res = await fetcher(`${url}/auth/v1/user?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "PUT",
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  })
  if (res.ok) return
  const body = (await res.json().catch(() => null)) as { error_code?: string; msg?: string; message?: string } | null
  if (res.status === 429) throw new MerchantError("RATE_LIMITED", 429)
  if (body?.error_code === "email_exists" || /already been registered/i.test(String(body?.msg || body?.message))) throw new MerchantError("EMAIL_IN_USE", 409)
  console.error("email change refused", res.status, body?.error_code)
  throw new MerchantError("EMAIL_CHANGE_FAILED", 502)
}

export async function recordEmailChange(userId: string, oldEmail: string, newEmail: string, db: any = createServerClient()) {
  const replaced = await db.from("email_changes").update({ status: "replaced" }).eq("user_id", userId).eq("status", "requested")
  if (isMissingSchemaError(replaced.error)) return
  check(replaced.error)
  check((await db.from("email_changes").insert({ user_id: userId, old_email: oldEmail, new_email: newEmail })).error)
}

/** Catches up the profile when the confirmation happened and the database trigger is not installed. */
export async function syncProfileEmail(userId: string, authEmail: string, profileEmail: string | undefined, db: any = createServerClient()) {
  if (!authEmail || !profileEmail || authEmail.toLowerCase() === profileEmail.toLowerCase()) return
  const updated = await db.from("users").update({ email: authEmail, updated_at: new Date().toISOString() }).eq("id", userId)
  if (updated.error) return console.error("email sync failed", updated.error.message)
  const done = await db.from("email_changes").update({ status: "confirmed", confirmed_at: new Date().toISOString() }).eq("user_id", userId).eq("status", "requested").eq("new_email", authEmail.toLowerCase())
  if (done.error && !isMissingSchemaError(done.error)) console.error("email sync failed", done.error.message)
}

export interface EmailChange { id: string; old_email: string; new_email: string; status: string; requested_at: string; confirmed_at: string | null }

/** `null` before email-changes.sql has run. */
export async function emailChanges(userId: string, db: any = createServerClient()): Promise<EmailChange[] | null> {
  const { data, error } = await db.from("email_changes").select("id,old_email,new_email,status,requested_at,confirmed_at").eq("user_id", userId).order("requested_at", { ascending: false }).limit(20)
  if (isMissingSchemaError(error)) return null
  check(error)
  return (data || []) as EmailChange[]
}
