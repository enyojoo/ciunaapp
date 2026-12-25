import type { CommunityId } from "./communities"

/**
 * The order of stores and products in Food and Mart. A shopper's communities change the order and never hide a store:
 * their communities first, then open now, rating, stores they ordered from or saved, name. Plain rules, so a seller can be told why.
 */
export type RankableStore = {
  id: string
  name?: string | null
  communities?: string[] | null
  is_open?: boolean | null
  hours_configured?: boolean | null
  is_paused?: boolean | null
  rating_avg?: number | string | null
  rating_count?: number | null
}

/** True when the store serves at least one of the shopper's communities. */
export function servesAnyCommunity(v: { communities?: string[] | null }, mine: readonly string[]): boolean {
  return (v.communities || []).some((c) => mine.includes(c))
}

/** A rating counts more the more people gave it, so one 5.0 does not outrank a hundred 4.8s. Unrated stores sit in the middle. */
export function fairRating(v: RankableStore): number {
  const n = Math.max(0, Number(v.rating_count) || 0)
  const avg = Number(v.rating_avg) || 0
  return n > 0 && avg > 0 ? (avg * n + 4 * 5) / (n + 5) : 4
}

/** Closed or paused right now. A store with no hours set is taken as open. */
const shut = (v: RankableStore) => Boolean(v.is_paused) || (Boolean(v.hours_configured) && v.is_open === false)

/** `known` is the stores the shopper ordered from or saved. It settles ratings that look the same (one decimal). */
export function rankStores<T extends RankableStore>(stores: T[], mine: readonly CommunityId[], known: ReadonlySet<string> = new Set()): T[] {
  const score = (v: T) => [servesAnyCommunity(v, mine) ? 1 : 0, shut(v) ? 0 : 1, Math.round(fairRating(v) * 10), known.has(v.id) ? 1 : 0]
  const scored = stores.map((v) => ({ v, s: score(v) }))
  scored.sort((a, b) => {
    for (let i = 0; i < a.s.length; i++) if (a.s[i] !== b.s[i]) return b.s[i]! - a.s[i]!
    return (a.v.name || "").localeCompare(b.v.name || "")
  })
  return scored.map((x) => x.v)
}

/** Small steady hash, so an order can change from day to day and stay put within one. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  // Final mix: ids that differ by one character should not end up side by side.
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return (h ^ (h >>> 13)) >>> 0
}

/**
 * Splits a line's stores into the shopper's own row and "Discover other communities". Discovery holds stores that name
 * communities, none of them the shopper's: open and rated 4 or better first, in an order that changes daily. Stores that
 * name no community stay in the main row. With no choice made, or nothing for it here, there is no split.
 */
export function splitForDiscovery<T extends RankableStore>(ranked: T[], mine: readonly CommunityId[], day: string, max = 8): { main: T[]; discover: T[] } {
  if (mine.length === 0 || !ranked.some((v) => servesAnyCommunity(v, mine))) return { main: ranked, discover: [] }
  const other = (v: T) => (v.communities || []).length > 0 && !servesAnyCommunity(v, mine)
  const tier = (v: T) => (shut(v) ? 0 : 2) + (fairRating(v) >= 4 ? 1 : 0)
  const discover = ranked
    .filter(other)
    .sort((a, b) => tier(b) - tier(a) || hash(day + a.id) - hash(day + b.id))
    .slice(0, max)
  return { main: ranked.filter((v) => !other(v)), discover }
}
