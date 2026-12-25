import type { NextRequest } from "next/server"

const FINLAND_PEER = "35.228.130.12"
const STAMP = "x-easner-client-ip"

function firstHop(raw: string | null): string | null {
  const first = String(raw ?? "").split(",")[0]?.trim()
  return first || null
}

function peerIp(headers: Headers): string | null {
  return firstHop(headers.get("x-vercel-forwarded-for")) || firstHop(headers.get("x-real-ip"))
}

/** The Finland VM is a proxy, never a login location. */
function visitor(ip: string | null): string | null {
  if (!ip || ip === FINLAND_PEER) return null
  return ip
}

/** The stamp only counts from the proxy's own network: anyone can add the header to a direct request. */
function viaProxy(headers: Headers): boolean {
  const peer = peerIp(headers)
  if (peer === FINLAND_PEER) return true
  return Boolean(peer && firstHop(headers.get(STAMP)) && (peer.startsWith("34.") || peer.startsWith("35.")))
}

/**
 * Visitor IP for login attempts and rate limits — the phone/network, not the proxy.
 * Direct Vercel: `x-vercel-forwarded-for`.
 * Via Finland Caddy: Vercel sees 35.228.130.12; use `x-easner-client-ip` or Caddy’s
 * `X-Forwarded-For` first hop so USA/UK logins stay USA/UK.
 */
export function getClientIp(request: NextRequest | Request): string {
  const headers = request.headers
  const peer = peerIp(headers)
  const forwarded = firstHop(headers.get("x-forwarded-for"))
  const stamp = firstHop(headers.get(STAMP))
  if (peer === FINLAND_PEER) return visitor(stamp) || visitor(forwarded) || "unknown"
  if (viaProxy(headers)) return visitor(stamp) || "unknown"
  return visitor(peer) || visitor(forwarded) || "unknown"
}

const COUNTRY = /^[A-Z]{2}$/

/**
 * Roughly where the request came from, from Vercel's own lookup. Null when it came through a proxy: Vercel then sees
 * the proxy's place. `lib/ip-place.ts` then asks MaxMind.
 */
export function getClientPlace(request: NextRequest | Request): { country: string | null; city: string | null } {
  const headers = request.headers
  const none = { country: null, city: null }
  if (viaProxy(headers)) return none
  const country = String(headers.get("x-vercel-ip-country") || "").toUpperCase()
  if (!COUNTRY.test(country)) return none
  let city: string | null = null
  try {
    city = decodeURIComponent(headers.get("x-vercel-ip-city") || "").trim().slice(0, 80) || null
  } catch {
    city = null
  }
  return { country, city }
}

export function getClientUserAgent(request: NextRequest): string {
  return request.headers.get("user-agent") || "unknown"
}
