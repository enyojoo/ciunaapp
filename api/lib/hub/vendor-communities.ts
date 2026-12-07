import { MAX_STORE_COMMUNITIES, isCommunityId, type CommunityId } from "@ciuna/shared"

/** Strict parse for Office vendor writes. Unknown ids, duplicates, and more than five are rejected. */
export function parseVendorCommunities(v: unknown): CommunityId[] {
  if (!Array.isArray(v)) throw new Error("COMMUNITIES_INVALID")
  if (v.length > MAX_STORE_COMMUNITIES) throw new Error("COMMUNITIES_INVALID")
  const seen = new Set<string>()
  const out: CommunityId[] = []
  for (const id of v) {
    if (!isCommunityId(id) || seen.has(id)) throw new Error("COMMUNITIES_INVALID")
    seen.add(id)
    out.push(id)
  }
  return out
}
