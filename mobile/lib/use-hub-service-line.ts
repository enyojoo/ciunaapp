import { useEffect } from "react"
import { findHubServiceLineBySlug, type HubServiceLineRow } from "@ciuna/shared"
import { fetchWithAuth } from "@/lib/api"
import { subscribeOfficeConfigRevalidate } from "./config-revalidate-bus"
import { useCachedQuery } from "./use-cached-query"

/** Shared across every slug — one cached fetch of the full list, not one per caller. */
const SERVICE_LINES_CACHE_KEY = "ciuna_hub_service_lines_v3"
const SERVICE_LINES_TTL_MS = 60_000

/** A tile for a line that is not open yet. */
export type SoonLine = { slug: string; title: string; short_description: string | null; icon_url: string | null; translations?: HubServiceLineRow["translations"] }
type Payload = { lines: HubServiceLineRow[]; soon: SoonLine[] }

/** What Home shows as "Soon" when the server does not say. */
const DEFAULT_SOON: SoonLine[] = [
  { slug: "move", title: "Move", short_description: "Rides and relocation", icon_url: null },
  { slug: "home", title: "Home", short_description: "Renting, utilities", icon_url: null },
]

async function fetchServiceLines(): Promise<Payload> {
  const res = await fetchWithAuth("/api/hub/service-lines")
  if (!res.ok) throw new Error("Failed to load service lines")
  const data = (await res.json()) as { serviceLines?: HubServiceLineRow[]; comingSoonLines?: SoonLine[] }
  const lines = data.serviceLines || []
  const soon = (data.comingSoonLines ?? DEFAULT_SOON).filter((s) => !lines.some((l) => l.slug === s.slug))
  return { lines, soon }
}

/** The full Office Hub Services grid (Home screen) — one shared cache entry. */
export function useHubServiceLines() {
  const query = useCachedQuery<Payload>(SERVICE_LINES_CACHE_KEY, fetchServiceLines, {
    ttlMs: SERVICE_LINES_TTL_MS,
  })
  useEffect(
    () => subscribeOfficeConfigRevalidate("hubServiceLines", () => void query.revalidate()),
    [query.revalidate],
  )
  return { ...query, data: query.data?.lines ?? null, soon: query.data?.soon ?? [] }
}

/** Office Hub Services row for a route slug — reads the same cached list above. */
export function useHubServiceLine(slug: string): HubServiceLineRow | null {
  const key = slug.trim() ? SERVICE_LINES_CACHE_KEY : null
  const { data } = useCachedQuery<Payload>(key, fetchServiceLines, { ttlMs: SERVICE_LINES_TTL_MS })
  if (!data) return null
  return findHubServiceLineBySlug(data.lines, slug.trim())
}
