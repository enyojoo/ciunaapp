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
  if (peer && stamp && (peer.startsWith("34.") || peer.startsWith("35."))) {
    return visitor(stamp) || "unknown"
  }
  return visitor(peer) || visitor(forwarded) || "unknown"
}

export function getClientUserAgent(request: NextRequest): string {
  return request.headers.get("user-agent") || "unknown"
}
