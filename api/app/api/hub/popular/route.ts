import { visibleListings } from "@/lib/listing-gate"
import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { withErrorHandling } from "@/lib/auth-utils"

/** "Popular near you" on Search: the categories most of the live Food and Mart products belong to. Public, aggregated, no customer data. */
export const GET = withErrorHandling(async (_request: NextRequest) => {
  const db = createServerClient()
  const { data } = await db.from("hub_products").select("id,category").eq("status", "live").in("service_line_slug", ["food", "mart"]).not("category", "is", null).limit(2000)
  const counts = new Map<string, number>()
  for (const r of await visibleListings(db, "hub_products", (data || []) as { id: string; category: string | null }[])) {
    const c = String(r.category || "").trim()
    if (c.length >= 2 && c.length <= 30 && c.toLowerCase() !== "other") counts.set(c, (counts.get(c) || 0) + 1)
  }
  const terms = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c)
  const res = NextResponse.json({ terms })
  res.headers.set("Cache-Control", "public, max-age=600, stale-while-revalidate=1800")
  return res
})
