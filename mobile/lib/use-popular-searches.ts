import { useCachedQuery } from "@/lib/use-cached-query"
import { fetchWithAuth } from "@/lib/api"

/** Popular terms for Search from the live catalogue; empty until loaded or when the catalogue is too small (the caller uses its fixed list then). */
export function usePopularSearches(): string[] {
  const { data } = useCachedQuery<string[]>(
    "ciuna_popular_searches",
    async () => {
      const res = await fetchWithAuth("/api/hub/popular")
      if (!res.ok) return []
      return ((await res.json()) as { terms?: string[] }).terms || []
    },
    { ttlMs: 600_000 },
  )
  return data || []
}
