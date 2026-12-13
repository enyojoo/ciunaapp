import { useCachedQuery } from "@/lib/use-cached-query"
import { fetchWithAuth } from "@/lib/api"

export type RemoteHomeSlide = { id: string; title: Record<string, string>; body: Record<string, string>; href?: string; ad?: boolean }

/** Home hero slides from Office. No slides there (or offline): the caller falls back to the built-in three. */
export function useHomeSlides(): RemoteHomeSlide[] {
  const { data } = useCachedQuery<RemoteHomeSlide[]>(
    "ciuna_home_slides",
    async () => {
      const res = await fetchWithAuth("/api/hub/home-slides")
      if (!res.ok) return []
      const body = (await res.json()) as { slides?: RemoteHomeSlide[] }
      return body.slides || []
    },
    { ttlMs: 120_000 },
  )
  return data || []
}
