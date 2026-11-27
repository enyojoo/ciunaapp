import type { SupabaseClient } from "@supabase/supabase-js"
import { currencyService } from "@/lib/database"
import { createServerClient } from "@/lib/supabase"
import { isBitbankerConfigured } from "./config"
import { exchangePrediction, numField } from "./prediction"
import { resolveUsdtDeskRate, usdtForLocalPayout } from "./rub-local-send-legs"

/**
 * Market protection for a Send transfer waiting on a Bitbanker QR.
 *
 * Ciuna fixes the customer's receive amount in the quote, but the USDT that pays for it is bought at the market after the
 * customer pays, and the rate is not locked. So the quoted amounts are guaranteed for a short time only (10 minutes,
 * `transactions.rate_locked_until`). When the guarantee is about to end the quote is checked again with today's prediction and
 * today's desk rate: if the same QR amount still buys enough USDT for the payout, the guarantee is renewed (the customer keeps
 * the same QR and loses nothing). If not, it lapses and the app says so; a payment after that is settled on the USDT that
 * actually arrives (see settlement.ts), never refunded. The guarantee is capped below the QR's own life of one hour.
 */
export const RATE_WINDOW_MS = 10 * 60_000
/** A transfer is never kept open past this age: the QR itself stops working at 60 minutes. */
export const RATE_WINDOW_MAX_AGE_MS = 55 * 60_000

export type WindowDecision = { extend: false; reason: "market_moved" | "no_room" | "unknown" } | { extend: true; newExpiry: number }

/** Pure rule: renew only when today's USDT still covers the payout and the renewal buys at least a minute more. */
export function windowDecision(input: { predictedUsdt: number | null; requiredUsdt: number | null; now: number; createdAt: number; currentExpiry: number }): WindowDecision {
  const { predictedUsdt, requiredUsdt, now, createdAt, currentExpiry } = input
  if (predictedUsdt == null || requiredUsdt == null) return { extend: false, reason: "unknown" }
  if (predictedUsdt + 1e-9 < requiredUsdt) return { extend: false, reason: "market_moved" }
  const newExpiry = Math.min(now + RATE_WINDOW_MS, createdAt + RATE_WINDOW_MAX_AGE_MS)
  if (newExpiry - currentExpiry < 60_000) return { extend: false, reason: "no_room" }
  return { extend: true, newExpiry }
}

export type RequoteDeps = {
  predictUsdt: (invoiceBaseB: number) => Promise<number | null>
  deskRate: (receiveCurrency: string) => Promise<number | null>
  now: () => number
}

/** Today's USDT desk rate for a receive currency (local units per USDT), from the Office rates. */
export async function currentDeskRate(receiveCurrency: string): Promise<number | null> {
  const cur = receiveCurrency.trim().toUpperCase()
  const row = cur === "USD" ? { rate: 1 } : await currencyService.getRate("USD", cur)
  return resolveUsdtDeskRate(cur, row ? Number(row.rate) : null).desk
}

const defaultDeps: RequoteDeps = {
  async predictUsdt(volume) {
    const p = await exchangePrediction({ volume, fresh: true })
    return numField(p.volume_take_final)
  },
  deskRate: currentDeskRate,
  now: () => Date.now(),
}

/**
 * Renews or leaves alone every Bitbanker transfer whose rate guarantee ends within the next 90 seconds. Runs every minute. Returns what it did. A failure for one transfer never stops the others and never extends anything.
 */
export async function renewRateWindows(
  admin: SupabaseClient = createServerClient(),
  deps: RequoteDeps = defaultDeps,
  limit = 20,
): Promise<{ checked: number; extended: number; declined: number }> {
  if (!isBitbankerConfigured()) return { checked: 0, extended: 0, declined: 0 }
  const now = deps.now()
  const { data, error } = await admin
    .from("transactions")
    .select("id, transaction_id, send_quote_id, created_at, rate_locked_until, gateway_status")
    .eq("payment_provider", "bitbanker")
    .eq("status", "pending")
    .not("rate_locked_until", "is", null)
    .not("send_quote_id", "is", null)
    .lte("rate_locked_until", new Date(now + 90_000).toISOString())
    .gte("rate_locked_until", new Date(now - 60_000).toISOString())
    .limit(limit)
  if (error) throw new Error(error.message)
  let checked = 0, extended = 0, declined = 0
  for (const t of (data || []) as { id: string; send_quote_id: string; created_at: string; rate_locked_until: string; gateway_status: string | null }[]) {
    // Money already arrived or is being checked: nothing to renew.
    if (t.gateway_status && !["pending", ""].includes(t.gateway_status)) continue
    checked++
    try {
      const { data: quote } = await admin.from("send_quotes").select("invoice_base_b, receive_amount, receive_currency").eq("id", t.send_quote_id).maybeSingle()
      const q = quote as { invoice_base_b: number | string; receive_amount: number | string; receive_currency: string } | null
      if (!q) { declined++; continue }
      const [predictedUsdt, desk] = await Promise.all([deps.predictUsdt(Number(q.invoice_base_b)), deps.deskRate(q.receive_currency)])
      const requiredUsdt = desk ? usdtForLocalPayout(Number(q.receive_amount), desk) : null
      const decision = windowDecision({ predictedUsdt, requiredUsdt, now, createdAt: new Date(t.created_at).getTime(), currentExpiry: new Date(t.rate_locked_until).getTime() })
      if (!decision.extend) { declined++; continue }
      const { error: upErr } = await admin.from("transactions").update({ rate_locked_until: new Date(decision.newExpiry).toISOString(), updated_at: new Date(now).toISOString() }).eq("id", t.id).eq("status", "pending")
      if (upErr) throw new Error(upErr.message)
      extended++
    } catch (e) {
      // Unknown market: do not renew; the guarantee lapses and the app tells the customer.
      declined++
      console.error("bitbanker window renewal failed for one transfer", (e as Error)?.message)
    }
  }
  return { checked, extended, declined }
}
