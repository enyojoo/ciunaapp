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
 * Visitor IP. Trust `x-easner-client-ip` only when the Vercel peer is the Finland VM
 * or a Google frontend *and* the stamp is present. Ciuna’s Caddy does not set that
 * header, so missing stamp must fall back to Vercel’s forwarded IP — otherwise every
 * login shares `unknown` and the auth rate limit fires globally.
 */
export function getClientIp(request: NextRequest | Request): string {
  const headers = request.headers
  const peer = peerIp(headers)
  const stamp = firstHop(headers.get(STAMP))
  const googleOrFinland =
    Boolean(peer) && (peer === FINLAND_PEER || peer.startsWith("34.") || peer.startsWith("35."))
  if (stamp && googleOrFinland) return stamp
  return peer || firstHop(headers.get("x-forwarded-for")) || "unknown"
}

export function getClientUserAgent(request: NextRequest): string {
  return request.headers.get("user-agent") || "unknown"
}
