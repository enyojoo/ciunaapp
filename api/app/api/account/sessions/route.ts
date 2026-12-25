import { authedRoute } from "@/lib/merchant/http"
import { MerchantError } from "@/lib/merchant/errors"
import { rateLimit } from "@/lib/rate-limit"
import { createServerClient } from "@/lib/supabase"
import { getAccessTokenFromRequest } from "@/lib/supabase-server-helpers"
import { placeOfRequest } from "@/lib/ip-place"
import { getClientUserAgent } from "@/lib/request-client-meta"
import { deviceName, sessionIdOf, toDeviceSession, type DeviceRow, type DeviceSession } from "@/lib/account/sessions"

export const dynamic = "force-dynamic"

const LANGS = ["en", "ru", "fr", "es", "pt", "zh"]

/** { enabled, sessions }: the caller's signed-in devices. enabled is false until customer-screens.sql has run. */
export const GET = authedRoute(async (req, user) => {
  const db = createServerClient()
  const asked = req.nextUrl.searchParams.get("lang") || "en"
  const lang = LANGS.includes(asked) ? asked : "en"
  // Before signed-in-devices.sql has run there is only the plain list, without models or places.
  let { data, error } = await db.rpc("user_devices_list", { p_user: user.id })
  if (error) ({ data, error } = await db.rpc("user_sessions_list", { p_user: user.id }))
  if (error) return { enabled: false, sessions: [] as DeviceSession[] }
  const own = sessionIdOf(getAccessTokenFromRequest(req))
  const sessions = ((data || []) as DeviceRow[]).map((s) => toDeviceSession(s, own, lang))
  return { enabled: true, sessions: sessions.sort((a, b) => Number(b.current) - Number(a.current)) }
})

/** The app says which device this session is on. The place comes from the request, never from the app. */
export const POST = authedRoute(async (req, user) => {
  if (!(await rateLimit(`session-seen:${user.id}`, 60, 3600))) throw new MerchantError("RATE_LIMITED", 429)
  const session = sessionIdOf(getAccessTokenFromRequest(req))
  if (!session) return { ok: false }
  const body = (await req.json().catch(() => null)) as { device?: unknown; platform?: unknown } | null
  const platform = body?.platform === "ios" || body?.platform === "android" ? body.platform : "web"
  const model = typeof body?.device === "string" ? body.device.replace(/[^\p{L}\p{N} .,()'+_-]/gu, "").trim().slice(0, 60) : ""
  const db = createServerClient()
  const { country, city, net } = await placeOfRequest(req, async () => {
    const { data } = await db.from("user_session_devices").select("country, city, net").eq("session_id", session).eq("user_id", user.id).maybeSingle()
    return data
  })
  const { error } = await db.rpc("user_device_seen", {
    p_user: user.id,
    p_session: session,
    p_device: platform === "web" ? deviceName(getClientUserAgent(req)) : model || null,
    p_platform: platform,
    p_country: country,
    p_city: city,
    p_net: net,
  })
  return { ok: !error }
})
