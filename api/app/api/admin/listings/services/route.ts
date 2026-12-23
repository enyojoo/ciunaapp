import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"

export const dynamic = "force-dynamic"

const TABS = ["pending", "approved", "rejected", "all"]

/**
 * Expert services for review. GET ?tab=pending|approved|rejected|all&limit=50&offset=0
 * -> { services: [{ ...service, expert: { id, display_name, slug, merchant_id, is_published } }], total }
 */
export const GET = adminRoute("listings.review", async (req) => {
  const sp = new URL(req.url).searchParams
  const tab = sp.get("tab") || "pending"
  assert(TABS.includes(tab), "INVALID_TAB")
  const limit = Math.min(Math.max(Number(sp.get("limit")) || 50, 1), 100)
  const offset = Math.max(Number(sp.get("offset")) || 0, 0)
  const db = createServerClient()
  let q: any = db.from("expert_services").select("*", { count: "exact" })
  if (tab !== "all") q = q.eq("review_status", tab)
  const { data, error, count } = await q.order("updated_at", { ascending: tab === "pending" }).range(offset, offset + limit - 1)
  check(error)
  const rows = (data || []) as any[]
  const ids = [...new Set(rows.map((r) => r.expert_profile_id))]
  const profiles = ids.length ? await db.from("expert_profiles").select("id,display_name,slug,merchant_id,is_published").in("id", ids) : { data: [], error: null }
  check(profiles.error)
  const byId = new Map(((profiles.data || []) as any[]).map((p) => [p.id, p]))
  return { services: rows.map((r) => ({ ...r, expert: byId.get(r.expert_profile_id) ?? null })), total: count ?? rows.length }
})
