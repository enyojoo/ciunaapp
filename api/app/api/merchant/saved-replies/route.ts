import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { tableExists } from "@/lib/merchant/messages"
import { cleanSavedReply, MAX_SAVED_REPLIES } from "@/lib/merchant/saved-replies"

const TABLE = "merchant_saved_replies"

export const GET = merchantRoute("messages", async (_req, { merchant }) => {
  if (!(await tableExists(TABLE))) return { available: false, replies: [] }
  const { data, error } = await createServerClient().from(TABLE).select("id,title,bodies").eq("merchant_id", merchant.id).order("created_at")
  check(error)
  return { available: true, replies: data || [] }
})

export const POST = merchantRoute("messages", async (req, { merchant }) => {
  assert(await tableExists(TABLE), "NOT_AVAILABLE", 409)
  const reply = cleanSavedReply(await readJson(req))
  const db = createServerClient()
  const count = await db.from(TABLE).select("id", { count: "exact", head: true }).eq("merchant_id", merchant.id)
  assert((count.count ?? 0) < MAX_SAVED_REPLIES, "TOO_MANY_REPLIES", 409)
  const { data, error } = await db.from(TABLE).insert({ merchant_id: merchant.id, ...reply }).select("id,title,bodies").single()
  check(error)
  return { reply: data }
})
