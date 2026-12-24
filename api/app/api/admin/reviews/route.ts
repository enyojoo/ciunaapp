import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"
import { nameWithInitial, parsePaging } from "@/lib/merchant/reviews"
import { reviewFlags } from "@/lib/office/review-flags"

export const dynamic = "force-dynamic"

/** How far back ?flagged=1 looks: flags are worked out from the text, not stored. */
const FLAG_SCAN = 500

/**
 * Office list. ?status=published|hidden&rating=1..5&q=merchant name&limit&offset. Each row carries `flags`.
 * `flagged=1` keeps only flagged reviews among the newest 500 that match.
 */
export const GET = adminRoute("merchants.read", async (req) => {
  const sp = new URL(req.url).searchParams
  const { limit, offset } = parsePaging(sp, 100, 50)
  const text = (sp.get("q") || "").trim().replace(/[%,()]/g, "")
  const flaggedOnly = sp.get("flagged") === "1"
  const merchantJoin = text ? "merchants!inner(display_name,type,slug)" : "merchants(display_name,type,slug)"
  const db = createServerClient()
  let q = db
    .from("reviews")
    .select(`id,order_id,user_id,merchant_id,target_type,rating,body,language,status,hidden_reason,reply,reply_at,created_at,users(first_name,last_name),${merchantJoin}`, { count: "exact" })
  const status = sp.get("status")
  if (status === "published" || status === "hidden") q = q.eq("status", status)
  const rating = Number(sp.get("rating"))
  if (Number.isInteger(rating) && rating >= 1 && rating <= 5) q = q.eq("rating", rating)
  if (text) q = q.ilike("merchants.display_name", `%${text}%`)
  const ordered = q.order("created_at", { ascending: false })
  const { data, error, count } = await (flaggedOnly ? ordered.range(0, FLAG_SCAN - 1) : ordered.range(offset, offset + limit - 1))
  check(error)
  let rows = (data || []) as any[]
  const flags = await reviewFlags(db, rows)
  let total = count ?? 0
  if (flaggedOnly) {
    rows = rows.filter((r) => flags[r.id]?.length)
    total = rows.length
    rows = rows.slice(offset, offset + limit)
  }
  const first = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v)
  return {
    reviews: rows.map((r) => {
      const { users, merchants, user_id: _author, ...rest } = r
      const u = first<any>(users)
      const m = first<any>(merchants)
      return { ...rest, flags: flags[r.id] ?? [], has_reply: Boolean(r.reply), customer: nameWithInitial(u?.first_name, u?.last_name), merchant: m ? { name: m.display_name, type: m.type, slug: m.slug } : null }
    }),
    total,
    scanned: flaggedOnly ? Math.min(count ?? 0, FLAG_SCAN) : null,
  }
})
