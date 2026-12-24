import type { createServerClient } from "@/lib/supabase"

/** Display names of Office staff by id. Unknown ids are absent. */
export async function staffNames(db: ReturnType<typeof createServerClient>, ids: Array<string | null | undefined>): Promise<Record<string, string>> {
  const unique = Array.from(new Set(ids.filter((x): x is string => !!x)))
  if (!unique.length) return {}
  const { data, error } = await db.from("admin_users").select("id,name,email").in("id", unique)
  if (error) return {}
  return Object.fromEntries((data || []).map((a: any) => [a.id, a.name || a.email]))
}
