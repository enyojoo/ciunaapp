import { createServerClient } from "@/lib/supabase"

const EVERY_MS = 5 * 60_000

/** Stamps when a staff member last had Office open, at most once in five minutes. A database without the column is left alone. */
export async function touchLastActive(adminId: string): Promise<void> {
  try {
    const stale = new Date(Date.now() - EVERY_MS).toISOString()
    await createServerClient().from("admin_users").update({ last_active_at: new Date().toISOString() }).eq("id", adminId).or(`last_active_at.is.null,last_active_at.lt.${stale}`)
  } catch {
    // Never in the way of the request that carried it.
  }
}
