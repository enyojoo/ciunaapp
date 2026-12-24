import { adminRoute } from "@/lib/merchant/http"
import { assert, check } from "@/lib/merchant/errors"
import { createServerClient } from "@/lib/supabase"
import { monthTotals, summarise } from "@/lib/office/limit-effect"

export const dynamic = "force-dynamic"

/** Who a limit change touches. ?level=1&currency=RUB&monthly=60000 (monthly is the proposed amount). Plans 2 and 3 apply to no one. */
export const GET = adminRoute("settings.manage", async (req) => {
  const sp = new URL(req.url).searchParams
  const level = Number(sp.get("level"))
  assert(Number.isInteger(level) && level >= 1 && level <= 3, "LIMIT_LEVEL_INVALID", 422)
  const currency = String(sp.get("currency") || "").toUpperCase()
  assert(/^[A-Z]{3}$/.test(currency), "LIMIT_CURRENCY_INVALID", 422)
  if (level !== 1) return { applies: false, effect: null }
  const db = createServerClient()
  const current = await db.from("send_limits").select("currency,monthly_amount").eq("level", level).maybeSingle()
  check(current.error)
  const row = current.data as any
  const totals = await monthTotals(db, currency)
  const proposed = Number(sp.get("monthly"))
  return {
    applies: true,
    effect: totals ? summarise(totals, currency, row && row.currency === currency ? Number(row.monthly_amount) : null, Number.isFinite(proposed) && proposed > 0 ? proposed : null) : null,
  }
})
