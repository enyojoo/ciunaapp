import type { SupabaseClient } from "@supabase/supabase-js"

/** Gateway values that mean money is already in flight. A closed window must not cancel those. */
const FUNDS_IN_FLIGHT = new Set(["paid", "processing", "succeeded", "confirmed", "authorized", "amount_mismatch", "converted"])

/**
 * A pending transfer whose payment window has closed is cancelled, the same way the expiry job does it.
 * Opening the order then shows "the payment time ran out" instead of another pay button.
 * A payment that arrives later is still applied by the invoice reconcile.
 */
export async function closeIfPaymentWindowEnded<T extends { id?: string; status?: string; payment_expires_at?: string | null; gateway_status?: string | null }>(
  admin: SupabaseClient,
  tx: T,
): Promise<T> {
  if (!tx.id || tx.status !== "pending" || !tx.payment_expires_at) return tx
  if (new Date(tx.payment_expires_at).getTime() > Date.now()) return tx
  if (FUNDS_IN_FLIGHT.has(String(tx.gateway_status || ""))) return tx
  const { data, error } = await admin
    .from("transactions")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", tx.id)
    .eq("status", "pending")
    .select("status")
    .maybeSingle()
  if (error || !data?.status) return tx
  return { ...tx, status: data.status }
}
