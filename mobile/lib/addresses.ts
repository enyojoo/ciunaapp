import { useAuth } from "@/lib/auth-context"
import { authJson } from "@/lib/social-api"
import { useCachedQuery } from "@/lib/use-cached-query"

export type SavedAddress = {
  id: string
  label: string | null
  recipientName: string | null
  addressLine: string
  phone: string
  city: string | null
  district: string | null
  note: string | null
  isDefault: boolean
}
export type AddressDraft = { label: string; recipientName: string; addressLine: string; phone: string; city: string; district: string; note: string; isDefault: boolean }
type Saved = { addresses: SavedAddress[]; max: number }

/**
 * The customer's saved delivery addresses. `available` stays false while the API cannot list them, so every entry point
 * to the feature stays hidden instead of failing.
 */
export function useSavedAddresses() {
  const { user } = useAuth()
  const q = useCachedQuery<Saved>(user ? `ciuna_addresses_${user.id}` : null, () => authJson<Saved>("/api/account/addresses"), { ttlMs: 30_000 })
  const addresses = q.data?.addresses ?? []
  return {
    addresses,
    max: q.data?.max ?? 20,
    available: Array.isArray(q.data?.addresses),
    loading: q.loading,
    error: q.error,
    revalidate: q.revalidate,
  }
}

export function saveAddress(draft: AddressDraft, id?: string) {
  return authJson<{ address: SavedAddress }>(id ? `/api/account/addresses/${id}` : "/api/account/addresses", { method: id ? "PATCH" : "POST", body: draft })
}

export function removeAddress(id: string) {
  return authJson<{ ok: true }>(`/api/account/addresses/${id}`, { method: "DELETE" })
}

export const addressDetail = (a: SavedAddress) => [a.city, a.district, a.recipientName, a.phone].filter(Boolean).join(" · ")
