import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { isUuid } from "@/lib/merchant/office"
import { emailChanges } from "@/lib/account/email-change"

export const dynamic = "force-dynamic"

/** A customer's email change requests (users.read). -> { available, email, changes: [{ old_email, new_email, status, requested_at, confirmed_at }] } */
export const GET = adminRoute("users.read", async (_req, _admin, params) => {
  assert(isUuid(params.id), "NOT_FOUND", 404)
  const db = createServerClient()
  const user = await db.from("users").select("email").eq("id", params.id).maybeSingle()
  check(user.error)
  assert(user.data, "NOT_FOUND", 404)
  const changes = await emailChanges(params.id, db)
  return { available: changes !== null, email: (user.data as { email: string }).email, changes: changes ?? [] }
})
