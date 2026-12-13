import { useEffect } from "react"
import { fetchWithAuth } from "./api"
import { useCachedQuery } from "./use-cached-query"
import { seedTransactionCache } from "./use-transaction"
import { primeOrderLookups } from "./use-order-lookup"
import type { CombinedTransaction } from "./types"

export const TX_TTL_MS = 2 * 60_000

export async function fetchTransactions(): Promise<CombinedTransaction[]> {
  const res = await fetchWithAuth("/api/transactions?type=all&limit=100")
  if (!res.ok) throw new Error("Failed to load transactions")
  const data = (await res.json()) as { transactions?: CombinedTransaction[] }
  const rows = data.transactions || []
  seedTransactionCache(rows)
  return rows
}

/** The combined send, order and booking list. Activities and Home share this one cache entry. */
export function useTransactions(userId: string | null | undefined) {
  const key = userId ? `ciuna_transactions_${userId}` : null
  const query = useCachedQuery<CombinedTransaction[]>(key, fetchTransactions, { ttlMs: TX_TTL_MS })
  // The list may come from the cache without a fetch; either way, get the order screens ready behind it.
  useEffect(() => {
    if (query.data) primeOrderLookups(query.data)
  }, [query.data])
  return query
}
