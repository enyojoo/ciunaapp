import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { withErrorHandling, createErrorResponse } from "@/lib/auth-utils"

export const GET = withErrorHandling(async (_request: NextRequest) => {
  const server = createServerClient()
  const { data, error } = await server
    .from("hub_service_lines")
    .select("*")
    .eq("is_enabled", true)
    .order("sort_order", { ascending: true })
    .order("slug", { ascending: true })

  if (error) {
    console.error("hub service-lines list", error)
    return createErrorResponse("Failed to load service lines", 500)
  }

  // Lines Office marks "Soon". Absent until service-line-soon.sql has run; the app then keeps its built-in tiles.
  const soon = await server.from("hub_service_lines").select("slug").eq("coming_soon", true).eq("is_enabled", false).order("sort_order", { ascending: true })

  const res = NextResponse.json({ serviceLines: data || [], ...(soon.error ? {} : { comingSoon: (soon.data || []).map((r) => r.slug) }) })
  res.headers.set("Cache-Control", "public, max-age=120, stale-while-revalidate=300")
  return res
})
