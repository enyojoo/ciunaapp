"use client"
import * as React from "react"
import { api } from "@/lib/api"

export interface EarningItem {
  id: string; order_id: string; currency: string; subtotal: number; delivery_fee: number; commission: number; net: number
  status: "pending" | "available" | "reversed"; fulfilled_at: string; release_at: string | null; released_at: string | null
  marketplace_orders: { public_id: string; line: string } | null
  /** Optional until the API exposes it (order_fees snapshot): the commission rule that produced the fee, e.g. "Food 8%". */
  fee_rule?: { line?: string | null; source?: string; percent?: number | null; fixed?: number | null; currency?: string | null } | string | null
  /** Optional: why a reversed row was reversed. */
  reversed_reason?: string | null
}

export interface Payout {
  id: string; currency: string; amount: number; fee: number; net: number
  status: "requested" | "approved" | "paid" | "rejected" | "cancelled"
  reference: string | null; reason: string | null
  method_snapshot: { kind?: string; label?: string; last4?: string | null } | null
  requested_at: string; decided_at: string | null; paid_at: string | null
}

export const grossOf = (i: EarningItem) => Number(i.subtotal) + Number(i.delivery_fee || 0)
export const orderNo = (i: EarningItem) => i.marketplace_orders?.public_id ?? i.order_id.slice(0, 8)
/** "Sber ···4417": the saved label with the last four digits, as the design writes a method. */
export const methodName = (m: { label?: string; last4?: string | null } | null | undefined, fallback: string) => `${m?.label || fallback}${m?.last4 ? ` ···${m.last4}` : ""}`
/** A payout that moved money out of the balance: requested, approved or paid. */
export const payoutCounts = (p: Payout) => p.status === "requested" || p.status === "approved" || p.status === "paid"
export const payoutDate = (p: Payout) => p.paid_at ?? p.requested_at

/** Statement lines for one calendar month and currency: orders, fees, refunds, net. They add up: orders - fees - refunds = net. */
export function summarize(items: EarningItem[], currency: string) {
  const rows = items.filter((i) => i.currency === currency)
  const live = rows.filter((i) => i.status !== "reversed")
  const reversed = rows.filter((i) => i.status === "reversed")
  const orders = rows.reduce((s, i) => s + grossOf(i), 0)
  const fees = live.reduce((s, i) => s + Number(i.commission || 0), 0)
  const refunds = reversed.reduce((s, i) => s + grossOf(i), 0)
  const net = live.reduce((s, i) => s + Number(i.net || 0), 0)
  return { count: rows.length, orders, fees, refunds, net }
}

export interface MonthRef { year: number; month: number } // month is 0-11
export const monthKey = (m: MonthRef) => `${m.year}-${String(m.month + 1).padStart(2, "0")}`
export const monthStart = (m: MonthRef) => new Date(m.year, m.month, 1)
export const monthEnd = (m: MonthRef) => new Date(m.year, m.month + 1, 1)
export const inMonth = (iso: string | null | undefined, m: MonthRef) => {
  if (!iso) return false
  const d = new Date(iso)
  return d >= monthStart(m) && d < monthEnd(m)
}
const pad = (n: number) => String(n).padStart(2, "0")
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** First and last day of a month as YYYY-MM-DD, for the CSV export. The current month ends today. */
export function monthRange(m: MonthRef, now = new Date()) {
  const last = new Date(m.year, m.month + 1, 0)
  return { from: day(monthStart(m)), to: day(last > now ? now : last) }
}
/** The last `n` months, newest first. */
export function recentMonths(n = 12, now = new Date()): MonthRef[] {
  return Array.from({ length: n }, (_, k) => { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); return { year: d.getFullYear(), month: d.getMonth() } })
}

const PAGE = 100
const MAX_PAGES = 20

/** Every earning row of a month, newest first, read page by page until the rows get older than the month. */
export function useMonthItems(month: MonthRef, enabled: boolean) {
  const [items, setItems] = React.useState<EarningItem[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const key = monthKey(month)
  React.useEffect(() => {
    if (!enabled) return
    let live = true
    setItems(null); setError(null)
    ;(async () => {
      const start = monthStart(month), end = monthEnd(month)
      const out: EarningItem[] = []
      try {
        for (let p = 0; p < MAX_PAGES; p++) {
          const res = await api<{ items: EarningItem[]; total: number }>(`/api/merchant/earnings/items?limit=${PAGE}&offset=${p * PAGE}`)
          out.push(...res.items.filter((i) => { const d = new Date(i.fulfilled_at); return d >= start && d < end }))
          const oldest = res.items[res.items.length - 1]
          if (!oldest || (p + 1) * PAGE >= res.total || new Date(oldest.fulfilled_at) < start) break
        }
        if (live) setItems(out)
      } catch (e) {
        if (live) setError((e as { code?: string })?.code ?? "UNAVAILABLE")
      }
    })()
    return () => { live = false }
  }, [key, enabled]) // eslint-disable-line react-hooks/exhaustive-deps
  return { items, error }
}
