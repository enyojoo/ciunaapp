import { adminRoute } from "@/lib/merchant/http"
import { check } from "@/lib/merchant/errors"
import { createServerClient } from "@/lib/supabase"
import { transferHolds } from "@/lib/office/transfer-holds"

export const dynamic = "force-dynamic"

/**
 * Open transfer holds with the held transfers (so an old one still shows under "On hold"), or, with `?id=`, the hold
 * history of one transfer.
 */
export const GET = adminRoute("support.read", async (req) => {
  const db = createServerClient()
  const id = new URL(req.url).searchParams.get("id") || undefined
  const result = await transferHolds(db, id)
  if (id || !result.holds.length) return { ...result, transactions: [] }
  const { data, error } = await db.from("transactions").select("*, recipient:recipients(*), user:users(first_name, last_name, email)").in("transaction_id", result.holds.map((h) => h.transaction_id))
  check(error)
  return { ...result, transactions: data || [] }
})
