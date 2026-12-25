import { useEffect, useMemo, useSyncExternalStore } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { COMMUNITY_IDS, vendorServesCommunity, type CommunityId } from "@ciuna/shared"
import { useHubCatalog } from "@/lib/use-hub-catalog"

/**
 * Two separate choices. `mine` is the communities the shopper shops from: asked once, changed in Account, and it only
 * changes the order of stores (packages/shared/src/hub/recommend.ts). It can hint at who someone is, so it stays on this
 * device, is cleared on log out and is never sent to Ciuna or a seller. `community` is a look at one community from the
 * header of Food and Mart: it narrows the lists until it is changed or the app is closed.
 */
const KEY = "ciuna_my_communities"
/** The header choice used to be saved. Remove what older versions left. */
const OLD_KEY = "ciuna_community"

type State = { community: CommunityId | null; mine: CommunityId[]; asked: boolean; ready: boolean }
let state: State = { community: null, mine: [], asked: false, ready: false }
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

function parseMine(raw: string | null): { mine: CommunityId[]; asked: boolean } {
  if (!raw) return { mine: [], asked: false }
  try {
    const v = JSON.parse(raw) as { ids?: unknown }
    return { mine: Array.isArray(v?.ids) ? COMMUNITY_IDS.filter((c) => (v.ids as unknown[]).includes(c)) : [], asked: true }
  } catch {
    return { mine: [], asked: false }
  }
}

function hydrate(): Promise<void> {
  if (state.ready) return Promise.resolve()
  if (!hydrating) {
    void AsyncStorage.removeItem(OLD_KEY).catch(() => undefined)
    hydrating = AsyncStorage.getItem(KEY)
      // A choice made while this was loading wins.
      .then((v) => (state.ready ? undefined : set({ ...parseMine(v), ready: true })))
      .catch(() => (state.ready ? undefined : set({ ready: true })))
  }
  return hydrating
}

function useStore(): State {
  useEffect(() => {
    void hydrate()
  }, [])
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

export function setCommunity(community: CommunityId | null) {
  set({ community })
}

/** Look at one community for now (header pill). */
export function useCommunity() {
  return { community: useStore().community, setCommunity }
}

/** Save the shopper's communities. An empty list means "asked, no preference". */
export async function setMyCommunities(ids: CommunityId[]): Promise<void> {
  const mine = COMMUNITY_IDS.filter((c) => ids.includes(c))
  set({ mine, asked: true, ready: true })
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ ids: mine }))
  } catch {
    /* storage unavailable: the choice just won't survive a restart */
  }
}

/** On log out: the next person on this device is asked for themselves. */
export async function clearMyCommunities(): Promise<void> {
  set({ mine: [], asked: false, community: null, ready: true })
  await AsyncStorage.removeItem(KEY).catch(() => undefined)
}

export function useMyCommunities() {
  const s = useStore()
  return { mine: s.mine, asked: s.asked, ready: s.ready }
}

/** Communities that at least one store of this line serves, in the order of the shared list. Empty until stores set them. */
export function useAvailableCommunities(line: "food" | "mart"): CommunityId[] {
  const catalog = useHubCatalog(line, true).data
  return useMemo(() => {
    const have = new Set((catalog?.vendors || []).flatMap((v) => v.communities || []))
    return COMMUNITY_IDS.filter((c) => have.has(c))
  }, [catalog])
}

export { vendorServesCommunity }
