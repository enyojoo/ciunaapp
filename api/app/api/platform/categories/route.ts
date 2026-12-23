import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { CATEGORY_SCOPES, loadCategories } from "@/lib/platform-lists"

export const dynamic = "force-dynamic"

/**
 * Public: active categories by scope. For `builtIn` ids the apps keep their own translations; for others use
 * names[language] or names.en. -> { categories: { food_menu: [{ id, names, builtIn }], ... } }
 */
export async function GET() {
  const db = createServerClient()
  const lists = await Promise.all(CATEGORY_SCOPES.map((s) => loadCategories(s, db)))
  return NextResponse.json({
    categories: Object.fromEntries(CATEGORY_SCOPES.map((s, i) => [s, lists[i]!.categories.filter((c) => c.active).map((c) => ({ id: c.id, names: c.names, builtIn: c.builtIn }))])),
  })
}
