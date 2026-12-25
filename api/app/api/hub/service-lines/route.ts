import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { withErrorHandling, createErrorResponse } from "@/lib/auth-utils"

type SoonRow = { slug: string; title: string; short_description: string | null; icon_url?: string | null; coming_soon?: boolean; translations?: unknown }

const BUILT_IN_SOON: SoonRow[] = [
  { slug: "move", title: "Move", short_description: "Rides and relocation" },
  { slug: "home", title: "Home", short_description: "Renting, utilities" },
]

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

  // Lines Office marks "Soon". Without the column (service-line-soon.sql) the app keeps its built-in tiles.
  const off = await server.from("hub_service_lines").select("*").eq("is_enabled", false).order("sort_order", { ascending: true })
  const hidden = (off.data || []) as SoonRow[]
  const ready = !off.error && [...(data || []), ...hidden].some((r) => "coming_soon" in r)
  // Move and Home stay on Home as "Soon" until Office has rows for them (home-soon-tiles.sql) and decides otherwise.
  const known = new Set([...(data || []), ...hidden].map((r) => String(r.slug)))
  const comingSoonLines = [
    ...hidden.filter((r) => r.coming_soon),
    ...BUILT_IN_SOON.filter((r) => !known.has(r.slug)),
  ].map(({ slug, title, short_description, icon_url, translations }) => ({ slug, title, short_description, icon_url: icon_url ?? null, translations: translations ?? null }))

  const res = NextResponse.json({
    serviceLines: data || [],
    // comingSoon (slugs only) is for app versions that do not read comingSoonLines.
    ...(ready ? { comingSoon: comingSoonLines.map((r) => r.slug), comingSoonLines } : {}),
  })
  res.headers.set("Cache-Control", "public, max-age=120, stale-while-revalidate=300")
  return res
})
