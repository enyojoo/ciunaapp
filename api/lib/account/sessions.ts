import { ruCityLabel } from "@ciuna/shared"

/** Signed-in devices: what to call each one, and which is the caller's own. */

export interface DeviceSession {
  id: string
  /** For example "Chrome · macOS" or "Ciuna · iPhone"; null when the sign-in did not say. */
  device: string | null
  /** Which picture to show. */
  kind: "phone" | "computer"
  /** ISO country for the flag, and the place in the viewer's language ("Vilnius, Lithuania"). Null when not known. */
  country: string | null
  place: string | null
  current: boolean
  lastSeenAt: string
}

export interface DeviceRow {
  id: string
  user_agent: string | null
  device?: string | null
  platform?: string | null
  country?: string | null
  city?: string | null
  last_seen_at: string
}

export function placeName(country: string | null | undefined, city: string | null | undefined, lang: string): string | null {
  if (!country) return null
  const name = new Intl.DisplayNames([lang, "en"], { type: "region" }).of(country) || country
  return city ? `${ruCityLabel(city, lang)}, ${name}` : name
}

export function toDeviceSession(row: DeviceRow, ownId: string | null, lang: string): DeviceSession {
  const device = row.device || deviceName(row.user_agent)
  const native = row.platform === "ios" || row.platform === "android"
  return {
    id: row.id,
    device,
    kind: native || /iPhone|iPad|Android/i.test(`${device} ${row.user_agent}`) ? "phone" : "computer",
    country: row.country || null,
    place: placeName(row.country, row.city, lang),
    current: row.id === ownId,
    lastSeenAt: row.last_seen_at,
  }
}

export function deviceName(userAgent: string | null): string | null {
  const ua = userAgent || ""
  // The native app: React Native's networking names the platform, not the app.
  if (/okhttp/i.test(ua)) return "Ciuna · Android"
  if (/CFNetwork|Darwin|Ciuna|Expo/i.test(ua) && !/Mozilla/.test(ua)) return "Ciuna · iPhone"
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : null
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /YaBrowser/.test(ua) ? "Yandex Browser" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : null
  return [browser, os].filter(Boolean).join(" · ") || null
}

/** The session id inside an access token the API has already verified. */
export function sessionIdOf(token: string | null | undefined): string | null {
  try {
    const payload = JSON.parse(Buffer.from(String(token).split(".")[1] || "", "base64url").toString("utf8"))
    return typeof payload.session_id === "string" ? payload.session_id : null
  } catch {
    return null
  }
}
