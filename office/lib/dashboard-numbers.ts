import { sumCompletedVolumeInBaseCurrency } from "@ciuna/shared"
import { resolveTransactionListLine } from "@ciuna/shared"
import { isReferralPayoutMirrorReference } from "@ciuna/shared"

export type Period = "today" | "7d" | "30d"
export const PERIODS: Array<{ key: Period; label: string; days: number }> = [
  { key: "today", label: "Today", days: 1 },
  { key: "7d", label: "7 days", days: 7 },
  { key: "30d", label: "30 days", days: 30 },
]

const LINES = ["Send", "Food", "Mart", "Experts"] as const
type Line = (typeof LINES)[number]

function lineOf(tx: any): Line | null {
  const line = resolveTransactionListLine({ type: tx.type, transaction_source: tx.transaction_source ?? null, reference: tx.reference ?? null }, tx.hub_product_category ?? null, tx.hub_snapshot ?? null)
  if (line.kind === "referral_payout") return null
  return line.kind === "send" ? "Send" : line.kind === "experts" ? "Experts" : line.line === "food" ? "Food" : "Mart"
}

/** The dashboard's numbers, all from the transactions Office has loaded (the latest 200). Nothing is estimated. */
export function dashboardNumbers(transactions: any[], base: string, rates: any[], period: Period, now = new Date()) {
  const days = PERIODS.find((p) => p.key === period)!.days
  const startOfDay = (back: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back).getTime()
  const at = (t: any) => new Date(t.created_at).getTime()
  const real = transactions.filter((t) => t && t.type !== "referral_payout" && !isReferralPayoutMirrorReference(t.reference))
  const between = (from: number, to: number) => real.filter((t) => at(t) >= from && at(t) < to)
  const volume = (list: any[]) => sumCompletedVolumeInBaseCurrency(list, base, rates)

  const from = startOfDay(days - 1)
  const before = startOfDay(2 * days - 1)
  const current = between(from, Infinity)
  const previous = between(before, from)
  // Only 200 rows are loaded: if the oldest of them is newer than a window's start, that window is incomplete.
  const oldest = transactions.length >= 200 ? Math.min(...transactions.map(at)) : 0
  const partial = oldest > from
  const comparable = oldest <= before
  const versus = period === "today" ? "vs yesterday" : `vs previous ${days} days`
  const compare = (a: number, b: number) => ({ now: a, delta: comparable && b > 0 ? `${a >= b ? "+" : "−"}${Math.abs(Math.round(((a - b) / b) * 100))}% ${versus}` : null, down: a < b })
  const count = (list: any[], orders: boolean) => list.filter((t) => (lineOf(t) === "Send") !== orders).length

  const week = Array.from({ length: 7 }, (_, i) => {
    const day = startOfDay(6 - i)
    return { key: day, label: new Date(day).toLocaleDateString("en-GB", { weekday: "short" }), list: between(day, startOfDay(5 - i)) }
  })
  const byLine = LINES.map((line) => ({ line, volume: volume(week.flatMap((d) => d.list).filter((t) => lineOf(t) === line)) }))
  const total = byLine.reduce((s, l) => s + l.volume, 0)

  return {
    volumeLabel: period === "today" ? "Volume today" : `Volume, ${days} days`,
    volume: compare(volume(current), volume(previous)),
    transfers: compare(count(current, false), count(previous, false)),
    orders: compare(count(current, true), count(previous, true)),
    days: week.map((d) => ({ key: d.key, label: d.label, volume: volume(d.list) })),
    shares: byLine.map((l) => ({ line: l.line, percent: total ? Math.round((l.volume / total) * 100) : 0 })),
    partial,
    loaded: transactions.length,
  }
}
