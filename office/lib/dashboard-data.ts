"use client"

import * as React from "react"
import { supabase } from "@/lib/supabase"

const PAGE = 1000

/** Every transaction since `days` ago (not only the latest 200 the lists load), and how many customers there are. */
async function load(days: number) {
  const since = new Date()
  since.setHours(0, 0, 0, 0)
  since.setDate(since.getDate() - days)

  const rows: any[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from("transactions").select("*").gte("created_at", since.toISOString()).order("created_at", { ascending: false }).range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if ((data ?? []).length < PAGE) break
  }

  // A hub purchase is Food or Mart by its product's category.
  const ids = [...new Set(rows.map((t) => String(t.hub_product_id ?? "").trim()).filter(Boolean))]
  const category = new Map<string, string>()
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await supabase.from("hub_products").select("id, category").in("id", ids.slice(i, i + 200))
    for (const p of data ?? []) category.set(String(p.id), String((p as any).category ?? ""))
  }

  const { count } = await supabase.from("users").select("id", { count: "exact", head: true })
  return {
    transactions: rows.map((t) => ({
      ...t,
      type: t.type === "referral_payout" ? t.type : t.transaction_source === "hub" || t.type === "hub" ? "hub" : "send",
      hub_product_category: category.get(String(t.hub_product_id ?? "").trim()) ?? null,
    })),
    customers: count ?? 0,
  }
}

export function useDashboardData(days = 60) {
  const [state, setState] = React.useState<{ transactions: any[]; customers: number } | null>(null)
  const [error, setError] = React.useState(false)
  const reload = React.useCallback(() => {
    setError(false)
    load(days).then(setState).catch((e) => { console.warn("Dashboard: could not load every transaction", e); setError(true) })
  }, [days])
  React.useEffect(reload, [reload])
  return { data: state, error, reload }
}
