import { merchantRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"

export const dynamic = "force-dynamic"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_BYTES = 100_000
const MAX_DRAFTS = 100
const isObject = (v: unknown) => Boolean(v) && typeof v === "object" && !Array.isArray(v)

/** Autosave. Body: { productId: string | null, base, form }. Writes only the draft, never the product. */
export const PUT = merchantRoute("catalog", async (req, { user, merchant }, params) => {
  assert(merchant.status !== "suspended", "MERCHANT_SUSPENDED", 403)
  assert(UUID.test(params.id), "INVALID_REQUEST")
  const body = await readJson(req)
  const productId = body.productId ? String(body.productId) : null
  assert(isObject(body.form) && isObject(body.base), "INVALID_REQUEST")
  assert(JSON.stringify([body.base, body.form]).length <= MAX_BYTES, "DRAFT_TOO_LARGE", 413)
  const db = createServerClient()
  if (productId) {
    assert(productId === params.id, "INVALID_REQUEST")
    const owned = await db.from("hub_products").select("id").eq("id", productId).eq("merchant_id", merchant.id).maybeSingle()
    check(owned.error)
    assert(owned.data, "PRODUCT_NOT_FOUND", 404)
  }
  const others = await db.from("product_drafts").select("id", { count: "exact", head: true }).eq("merchant_id", merchant.id).neq("id", params.id)
  assert(!isMissingSchemaError(others.error), "DRAFTS_NOT_READY", 409)
  check(others.error)
  assert((others.count ?? 0) < MAX_DRAFTS, "TOO_MANY_DRAFTS", 409)
  const updatedAt = new Date().toISOString()
  const { error } = await db.from("product_drafts").upsert({ merchant_id: merchant.id, id: params.id, product_id: productId, base: body.base, form: body.form, updated_by: user.id, updated_at: updatedAt }, { onConflict: "merchant_id,id" })
  assert(!isMissingSchemaError(error), "DRAFTS_NOT_READY", 409)
  check(error)
  return { updatedAt }
})

export const DELETE = merchantRoute("catalog", async (_req, { merchant }, params) => {
  assert(UUID.test(params.id), "INVALID_REQUEST")
  const { error } = await createServerClient().from("product_drafts").delete().eq("merchant_id", merchant.id).eq("id", params.id)
  if (!isMissingSchemaError(error)) check(error)
  return { ok: true }
})
