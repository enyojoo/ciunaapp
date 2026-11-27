import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"

const KINDS = ["order_new", "booking_new", "message_new", "payout_update", "merchant_status", "listing_review", "delivery_unarranged"]

async function snapshot(userId: string, merchantId: string) {
  const db = createServerClient()
  const prefs = await db.from("merchant_notification_prefs").select("email,muted_kinds").eq("user_id", userId).eq("merchant_id", merchantId).maybeSingle()
  check(prefs.error)
  return {
    prefs: prefs.data ?? { email: true, muted_kinds: [] },
    kinds: KINDS,
  }
}

export const GET = merchantRoute(null, async (_req, { user, merchant }) => snapshot(user.id, merchant.id))

export const PUT = merchantRoute(null, async (req, { user, merchant }) => {
  const b = await readJson(req)
  const muted: string[] = Array.isArray(b.muted_kinds) ? b.muted_kinds : []
  assert(muted.every((k) => KINDS.includes(k)), "KIND_INVALID")
  const { error } = await createServerClient().from("merchant_notification_prefs").upsert({ user_id: user.id, merchant_id: merchant.id, email: b.email !== false, muted_kinds: Array.from(new Set(muted)) })
  check(error)
  return snapshot(user.id, merchant.id)
})
