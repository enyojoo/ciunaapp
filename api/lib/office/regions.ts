import { DEFAULT_REGION, LIVE_REGIONS } from "@ciuna/shared"

/**
 * Countries. Everything stored today belongs to the default country, so a staff member limited to other countries may
 * open nothing yet. When a second country goes live its records need their own country, and this is where that is read.
 */
export type Regions = string[] | null

/** Null means every country. Unknown codes are dropped; an empty choice is refused by the caller. */
export function cleanRegions(input: unknown): Regions {
  if (input === null || input === undefined) return null
  const list = Array.isArray(input) ? input.map((v) => String(v).toUpperCase()) : []
  return LIVE_REGIONS.filter((r) => list.includes(r))
}

export function inRegion(regions: unknown, region: string = DEFAULT_REGION.code): boolean {
  return !Array.isArray(regions) || regions.includes(region)
}
