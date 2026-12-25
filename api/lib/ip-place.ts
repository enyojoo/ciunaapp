import { createHmac } from "node:crypto"
import { getClientIp, getClientPlace } from "@/lib/request-client-meta"

/**
 * Where a connection roughly is. Vercel's own lookup answers for direct requests at no cost. For the rest (the Finland
 * proxy) MaxMind is asked, when MAXMIND_ACCOUNT_ID and MAXMIND_LICENSE_KEY are set. Without them, or when MaxMind does
 * not answer, the place is simply not known: this never throws and never holds up a request for long.
 */
export interface Place {
  country: string | null
  city: string | null
}

const NONE: Place = { country: null, city: null }
const TIMEOUT_MS = 2000
/** geolite.info is the free service (1,000 lookups a day); geoip.maxmind.com is the paid, more accurate one. */
const HOSTS = ["geolite.info", "geoip.maxmind.com"]

export async function maxmindPlace(ip: string, fetcher: typeof fetch = fetch): Promise<Place> {
  const account = process.env.MAXMIND_ACCOUNT_ID?.trim()
  const key = process.env.MAXMIND_LICENSE_KEY?.trim()
  if (!account || !key || !/^[0-9a-f.:]+$/i.test(ip)) return NONE
  const asked = process.env.MAXMIND_HOST?.trim() || HOSTS[0]!
  const host = HOSTS.includes(asked) ? asked : HOSTS[0]
  try {
    const res = await fetcher(`https://${host}/geoip/v2.1/city/${encodeURIComponent(ip)}`, {
      headers: { Authorization: `Basic ${Buffer.from(`${account}:${key}`).toString("base64")}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    })
    if (!res.ok) {
      // 400 and 404 are ordinary (a private address, one not in the data). The rest need someone to look: bad key, daily limit.
      if (res.status !== 400 && res.status !== 404) console.error("maxmind lookup failed", res.status)
      return NONE
    }
    const body = (await res.json()) as { country?: { iso_code?: string }; city?: { names?: Record<string, string> } }
    const country = body.country?.iso_code
    if (!country || !/^[A-Z]{2}$/.test(country)) return NONE
    return { country, city: body.city?.names?.en || null }
  } catch {
    console.error("maxmind lookup failed", "no answer")
    return NONE
  }
}

/** A keyed fingerprint of the address: enough to notice the same connection, without storing the address. */
export function netOf(ip: string): string | null {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  if (!secret || ip === "unknown") return null
  return createHmac("sha256", secret).update(`net:${ip}`).digest("hex").slice(0, 32)
}

/** `known` is what was stored for this device last time: the same connection is not looked up again. */
export async function placeOfRequest(
  request: Request,
  known: () => Promise<(Place & { net: string | null }) | null>,
  fetcher: typeof fetch = fetch,
): Promise<Place & { net: string | null }> {
  const ip = getClientIp(request)
  const net = netOf(ip)
  const direct = getClientPlace(request)
  if (direct.country || ip === "unknown") return { ...direct, net }
  const before = net ? await known().catch(() => null) : null
  if (before?.country && before.net === net) return { country: before.country, city: before.city, net }
  return { ...(await maxmindPlace(ip, fetcher)), net }
}
