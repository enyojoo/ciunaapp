import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { areaMatches, normalizeRuCity, rankStores, servesAnyCommunity, vendorServesCity } from "@ciuna/shared"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useCommunity, useMyCommunities, vendorServesCommunity } from "@/lib/community"
import { useAuth } from "@/lib/auth-context"
import { useFavourites } from "@/lib/favourites"
import { useCachedQuery } from "@/lib/use-cached-query"
import { fetchTransactions } from "@/lib/use-transactions"
import { useHubCatalog } from "@/lib/use-hub-catalog"
import type { ExpertCatalogService, ExpertProfile, HubProduct, HubVendor } from "@/lib/types"

/**
 * The shopper's chosen area. It is a city taken from the delivery zones stores have configured (the same city names
 * checkout uses), never free text, so "stores near you" always means "stores that deliver to this city".
 * Device-local; shared by Food, Mart and Experts.
 */
const KEY = "ciuna_location_city"

type State = { city: string | null; ready: boolean }
let state: State = { city: null, ready: false }
let hydrating: Promise<void> | null = null
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const snapshot = () => state

function hydrate(): Promise<void> {
  if (state.ready) return Promise.resolve()
  if (!hydrating) {
    hydrating = AsyncStorage.getItem(KEY)
      .then((v) => set({ city: v && v.trim() ? v : null, ready: true }))
      .catch(() => set({ ready: true }))
  }
  return hydrating
}

export async function setLocationCity(city: string | null): Promise<void> {
  set({ city, ready: true })
  try {
    if (city) await AsyncStorage.setItem(KEY, city)
    else await AsyncStorage.removeItem(KEY)
  } catch {
    /* storage unavailable: the choice just won't survive a restart */
  }
}

export function useLocationCity(): { city: string | null; ready: boolean; setCity: (city: string | null) => Promise<void> } {
  useEffect(() => {
    void hydrate()
  }, [])
  const s = useSyncExternalStore(subscribe, snapshot, snapshot)
  return { city: s.city, ready: s.ready, setCity: setLocationCity }
}

const norm = (v: string) => v.trim().toLowerCase()

/** Cities any Food or Mart store delivers to (canonical English names for listed cities), A to Z. */
export function useDeliveryCities(): string[] {
  const food = useHubCatalog("food", true).data
  const mart = useHubCatalog("mart", true).data
  return useMemo(() => {
    const seen = new Map<string, string>()
    for (const v of [...(food?.vendors || []), ...(mart?.vendors || [])])
      for (const a of v.delivery_areas || []) {
        const name = normalizeRuCity(a.city) ?? a.city.trim()
        if (name && !seen.has(norm(name))) seen.set(norm(name), name)
      }
    return [...seen.values()].sort((a, b) => a.localeCompare(b))
  }, [food, mart])
}

const ORDERS_TTL_MS = 10 * 60_000
/** Orders that never went through say nothing about where someone shops. */
const NOT_BOUGHT = new Set(["pending", "failed", "cancelled", "expired"])

/**
 * Stores the shopper has paid for something in, or saved with a heart. Hearts are read as they were when the screen
 * opened, so a card never moves under the finger that saves it.
 */
function useKnownStoreIds(products: HubProduct[]): ReadonlySet<string> {
  const { data: favourites } = useFavourites()
  const { user } = useAuth()
  // The same saved list Activity shows.
  const orders = useCachedQuery(user ? `ciuna_transactions_${user.id}` : null, fetchTransactions, { ttlMs: ORDERS_TTL_MS }).data
  const [saved, setSaved] = useState<string[]>()
  useEffect(() => {
    if (favourites && !saved) setSaved(favourites.keys.filter((k) => k.startsWith("vendor:")).map((k) => k.slice(7)))
  }, [favourites, saved])
  return useMemo(() => {
    const bought = new Set<string>()
    for (const o of orders || []) {
      if (NOT_BOUGHT.has(String(o.status))) continue
      if (o.hub_product_id) bought.add(o.hub_product_id)
      // The lines kept with the order when it was placed.
      const lines = o.hub_snapshot?.items
      for (const i of Array.isArray(lines) ? (lines as { productId?: unknown }[]) : []) if (typeof i?.productId === "string") bought.add(i.productId)
    }
    const ids = new Set(saved)
    for (const p of products) if (p.vendor_id && bought.has(p.id)) ids.add(p.vendor_id)
    return ids
  }, [orders, products, saved])
}

/**
 * Stores and their products narrowed to the chosen city and community, stores in the recommended order. A city keeps
 * stores that deliver there, plus pickup-only and digital sellers; a community chosen in the header keeps only stores that
 * serve it, so digital items without a store drop out. The shopper's own communities hide nothing: they come first, and
 * `first` holds those stores so product lists can start with them too.
 */
export function useLocationFilter(vendors: HubVendor[], products: HubProduct[]) {
  const { city } = useLocationCity()
  const { community } = useCommunity()
  const { mine } = useMyCommunities()
  const known = useKnownStoreIds(products)
  return useMemo(() => {
    const kept = !city && !community ? vendors : vendors.filter((v) => vendorServesCity(v, city) && vendorServesCommunity(v, community))
    const ranked = rankStores(kept, mine, known)
    const first: ReadonlySet<string> = new Set(kept.filter((v) => servesAnyCommunity(v, mine)).map((v) => v.id))
    if (!city && !community) return { city, community, mine, vendors: ranked, products, first }
    const ok = new Set(kept.map((v) => v.id))
    const listed = new Set(vendors.map((v) => v.id))
    return {
      city,
      community,
      mine,
      vendors: ranked,
      products: products.filter((p) => (p.vendor_id ? ok.has(p.vendor_id) || (!listed.has(p.vendor_id) && !community) : !community)),
      first,
    }
  }, [city, community, mine, known, vendors, products])
}

export { areaMatches, vendorServesCity }

/** Experts and their services for the chosen city. A service is in person when its fulfilment is not online-only. */
export function useExpertAreaFilter(profiles: ExpertProfile[], services: ExpertCatalogService[]) {
  const { city } = useLocationCity()
  return useMemo(() => {
    if (!city) return { city, profiles, services }
    const byId = new Map(profiles.map((p) => [p.id, p]))
    return {
      city,
      profiles: profiles.filter((p) => areaMatches(p.service_area, city)),
      services: services.filter((s) => {
        if (s.fulfillment_type === "online" || !s.fulfillment_type) return true
        const p = byId.get(s.expert?.id)
        return !p || areaMatches(p.service_area, city)
      }),
    }
  }, [city, profiles, services])
}
