import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { cleanSavedReply } from "@/lib/merchant/saved-replies"

const TABLE = "merchant_saved_replies"

export const PATCH = merchantRoute("messages", async (req, { merchant }, params) => {
  const reply = cleanSavedReply(await readJson(req))
  const { data, error } = await createServerClient().from(TABLE).update({ ...reply, updated_at: new Date().toISOString() }).eq("id", params.id).eq("merchant_id", merchant.id).select("id,title,bodies")
  check(error)
  assert(data?.length, "REPLY_NOT_FOUND", 404)
  return { reply: data![0] }
})

export const DELETE = merchantRoute("messages", async (_req, { merchant }, params) => {
  const { data, error } = await createServerClient().from(TABLE).delete().eq("id", params.id).eq("merchant_id", merchant.id).select("id")
  check(error)
  assert(data?.length, "REPLY_NOT_FOUND", 404)
  return { ok: true }
})
