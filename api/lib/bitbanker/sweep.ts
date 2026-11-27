import type { SupabaseClient } from "@supabase/supabase-js"
import { createServerClient } from "@/lib/supabase"
import { isBitbankerConfigured } from "./config"
import { getInvoice } from "./invoices"
import { reconcileInvoice } from "./reconcile-payment"

/**
 * Safety net for a missed webhook: invoices of recent Send transfers that are still waiting for payment, or paid but not yet
 * confirmed as converted, are read back from Bitbanker and applied the same way a webhook is. Runs every minute from the
 * notifications cron. Bounded: at most `limit` invoices per run, each read once.
 */
export async function sweepBitbankerPayments(
  admin: SupabaseClient = createServerClient(),
  limit = 20,
  fetchInvoice: typeof getInvoice = getInvoice,
): Promise<{ checked: number; changed: number }> {
  if (!isBitbankerConfigured()) return { checked: 0, changed: 0 }
  const since = new Date(Date.now() - 6 * 3600_000).toISOString()
  const { data, error } = await admin
    .from("transactions")
    .select("gateway_payment_id, status, gateway_status")
    .eq("payment_provider", "bitbanker")
    .in("status", ["pending", "processing"])
    .not("gateway_payment_id", "is", null)
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(limit * 3)
  if (error) throw new Error(error.message)
  // Paid and converted (or flagged) transfers need nothing more from Bitbanker.
  const due = ((data || []) as { gateway_payment_id: string; status: string; gateway_status: string | null }[])
    .filter((t) => t.status === "pending" || t.gateway_status === "paid" || t.gateway_status === "authorized")
    .slice(0, limit)
  let changed = 0
  for (const t of due) {
    try {
      const result = await reconcileInvoice(admin, { id: t.gateway_payment_id }, fetchInvoice)
      if (result !== "recorded" && result !== "already_paid") changed++
    } catch (e) {
      console.error("bitbanker sweep failed for one invoice", (e as Error)?.message)
    }
  }
  return { checked: due.length, changed }
}
