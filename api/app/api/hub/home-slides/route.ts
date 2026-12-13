import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { withErrorHandling } from "@/lib/auth-utils"

type Text = Record<string, string>
export type HomeSlideRow = { id: string; title: Text; body: Text; href?: string; ad?: boolean; active?: boolean }

/** Home hero slides that Office manages (system_settings key `home_slides`, a JSON list). Empty list: the app uses its built-in slides. */
export const GET = withErrorHandling(async (_request: NextRequest) => {
  const server = createServerClient()
  const { data } = await server.from("system_settings").select("value").eq("key", "home_slides").maybeSingle()
  let slides: HomeSlideRow[] = []
  try {
    const parsed = JSON.parse(String((data as { value?: string } | null)?.value || "[]"))
    if (Array.isArray(parsed)) {
      slides = parsed
        .filter((s): s is HomeSlideRow => Boolean(s) && typeof s.id === "string" && s.active !== false && typeof s.title === "object" && typeof s.body === "object")
        .slice(0, 6)
        .map((s) => ({ id: s.id, title: s.title, body: s.body, ...(typeof s.href === "string" && s.href.startsWith("/") ? { href: s.href } : {}), ...(s.ad ? { ad: true } : {}) }))
    }
  } catch {
    slides = []
  }
  const res = NextResponse.json({ slides })
  res.headers.set("Cache-Control", "public, max-age=120, stale-while-revalidate=300")
  return res
})
