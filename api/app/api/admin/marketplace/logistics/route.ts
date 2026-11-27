import { marketplaceRoute } from "@/lib/marketplace/http"
import { db, assert, check } from "@/lib/marketplace/service"
import { NOT_COLLECTED_GRACE_MINUTES } from "@ciuna/shared"
import { DELIVERY_NUDGE_AFTER_HOURS } from "@/lib/push-events"

/**
 * ?from=YYYY-MM-DD&to=YYYY-MM-DD (UTC, `to` inclusive; default last 30 days).
 * Office logistics view: orders that need someone (delivery not arranged, pickup not collected, slot over capacity) and the
 * numbers that tell us whether delivery requests are worth automating.
 */
export const GET = marketplaceRoute(async (request) => {
  const sp = request.nextUrl.searchParams
  const day = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
  const toDay = day(sp.get("to"))
  const fromDay = day(sp.get("from"))
  const to = toDay ? new Date(new Date(`${toDay}T00:00:00Z`).getTime() + 86400000) : new Date()
  const from = fromDay ? new Date(`${fromDay}T00:00:00Z`) : new Date(to.getTime() - 30 * 86400000)
  assert(!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && to > from, "RANGE_INVALID", 400)
  const [exceptions, stats] = await Promise.all([
    db().rpc("marketplace_logistics_exceptions", { p_nudge_hours: DELIVERY_NUDGE_AFTER_HOURS, p_grace_minutes: NOT_COLLECTED_GRACE_MINUTES }),
    db().rpc("marketplace_logistics_stats", { p_from: from.toISOString(), p_to: to.toISOString(), p_grace_minutes: NOT_COLLECTED_GRACE_MINUTES }),
  ])
  check(exceptions.error)
  check(stats.error)
  return {
    exceptions: ((exceptions.data as any[]) || []).map((e) => ({ orderId: e.order_id, publicId: e.public_id, kind: e.kind, since: e.since, merchantId: e.merchant_id, title: e.title })),
    stats: stats.data,
    nudgeAfterHours: DELIVERY_NUDGE_AFTER_HOURS,
    notCollectedGraceMinutes: NOT_COLLECTED_GRACE_MINUTES,
  }
}, true)
