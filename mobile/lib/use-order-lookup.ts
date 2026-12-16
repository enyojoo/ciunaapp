import type { MarketplaceOrder } from "@ciuna/shared"
import { fetchWithAuth } from "./api"
import { isFresh, readCacheSync, writeCache } from "./cache"
import { useCachedQuery } from "./use-cached-query"
import type { CombinedTransaction } from "./types"

/** What /orders/<id> shows: a marketplace order (Food, Mart, Experts), or something else (a transfer or an older purchase). */
export type OrderLookup = { kind: "order"; order: MarketplaceOrder } | { kind: "other" }

const ORDER_TTL_MS = 20_000

export const orderLookupKey = (id: string) => `ciuna_order_${id.toUpperCase()}`

async function fetchLookup(id: string): Promise<OrderLookup> {
  const r = await fetchWithAuth(`/api/hub/orders/${encodeURIComponent(id)}?lookup=1`)
  if (!r.ok) throw new Error("ORDER_LOAD_FAILED")
  const order = ((await r.json()) as { order?: MarketplaceOrder | null }).order
  if (!order) return { kind: "other" }
  return { kind: "order", order }
}

/** Opens at once from what Activity already knows; refreshes quietly behind it. A spinner only shows the very first time. */
export function useOrderLookup(id: string | null | undefined) {
  return useCachedQuery<OrderLookup>(id ? orderLookupKey(id) : null, () => fetchLookup(id as string), { ttlMs: ORDER_TTL_MS })
}

/**
 * Called when the Activity list loads. Transfers and older purchases are known not to be marketplace orders, so they open
 * straight onto their own screen. The most recent marketplace orders are fetched ahead, a few at a time.
 */
export function primeOrderLookups(rows: CombinedTransaction[]): void {
  const ahead: string[] = []
  for (const tx of rows) {
    if (!tx?.transaction_id) continue
    const key = orderLookupKey(tx.transaction_id)
    if (!tx.marketplace_order) {
      const known = readCacheSync<OrderLookup>(key)
      if (!known || known.value.kind !== "other") void writeCache<OrderLookup>(key, { kind: "other" })
    } else if (ahead.length < 40 && !isFresh(readCacheSync(key), ORDER_TTL_MS)) {
      ahead.push(tx.transaction_id)
    }
  }
  // Four at a time, newest first, so the ones people open most are ready first.
  let next = 0
  const worker = async () => {
    while (next < ahead.length) {
      const id = ahead[next++]!
      try {
        void writeCache<OrderLookup>(orderLookupKey(id), await fetchLookup(id))
      } catch {
        /* opening the order will try again */
      }
    }
  }
  for (let i = 0; i < 4; i++) void worker()
}

