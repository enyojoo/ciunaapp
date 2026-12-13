"use client"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"

/** Orders (store) or booking requests (expert) waiting for a reply. One cached query shared by the bell and the nav badge. */
export function useNewCount() {
  const { merchant, can } = useSeller()
  const live = !!merchant && ["live", "paused"].includes(merchant.status) && can("orders")
  const q = useQuery<{ counts: { new: number } }>(live ? "shell:new" : null, () => api("/api/merchant/orders?status=new&limit=1"), { refreshMs: 30_000 })
  return { live, count: q.data?.counts.new ?? 0 }
}
