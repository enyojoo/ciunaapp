import { useCallback } from "react"
import { fetchWithAuth } from "./api"
import { useCachedQuery } from "./use-cached-query"

export type BitbankerEligibility = {
  status: string
  isVerifiedForSbp: boolean
  clientId: string | null
  reasons?: string[]
}

const TTL_MS = 2 * 60_000

async function fetchEligibility(refresh = false): Promise<BitbankerEligibility> {
  const res = await fetchWithAuth(refresh ? "/api/bitbanker/eligibility?refresh=1" : "/api/bitbanker/eligibility")
  if (!res.ok) {
    if (res.status === 503) {
      return { status: "unconfigured", isVerifiedForSbp: false, clientId: null }
    }
    throw new Error("Failed to load verification status")
  }
  return (await res.json()) as BitbankerEligibility
}

export function useBitbankerEligibility(userId: string | undefined) {
  const key = userId ? `bitbanker-eligibility-${userId}` : null
  const query = useCachedQuery<BitbankerEligibility>(key, () => fetchEligibility(false), { ttlMs: TTL_MS })

  /** Pull latest `is_verified_for_sbp` from Bitbanker (use when opening Send or after KYC). */
  const { revalidate, mutate } = query
  const revalidateFromPartner = useCallback(async () => {
    if (!key) return null
    try {
      const fresh = await fetchEligibility(true)
      mutate(fresh)
      return fresh
    } catch {
      await revalidate()
      return null
    }
  }, [key, mutate, revalidate])

  return { ...query, revalidateFromPartner }
}
