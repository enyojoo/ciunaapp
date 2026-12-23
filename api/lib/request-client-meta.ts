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

/**
 * Visitor IP. The Google load balancer and Finland Caddy stamp `x-easner-client-ip`.
 * Trust that stamp only when Vercel’s peer is the Finland VM or a Google frontend.
 */
export function getClientIp(request: NextRequest | Request): string {
  const headers = request.headers
  const peer = peerIp(headers)
  if (peer && (peer === FINLAND_PEER || peer.startsWith("34.") || peer.startsWith("35."))) {
    return firstHop(headers.get(STAMP)) || "unknown"
  }
  return peer || firstHop(headers.get("x-forwarded-for")) || "unknown"
}

export function getClientUserAgent(request: NextRequest): string {
  return request.headers.get("user-agent") || "unknown"
}
