import { authedRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { getAccessTokenFromRequest } from "@/lib/supabase-server-helpers"
import { deviceName, sessionIdOf, type DeviceSession } from "@/lib/account/sessions"

export const dynamic = "force-dynamic"

/** { enabled, sessions }: the caller's signed-in devices. enabled is false until customer-screens.sql has run. */
export const GET = authedRoute(async (req, user) => {
  const { data, error } = await createServerClient().rpc("user_sessions_list", { p_user: user.id })
  if (error) return { enabled: false, sessions: [] as DeviceSession[] }
  const own = sessionIdOf(getAccessTokenFromRequest(req))
  const sessions: DeviceSession[] = ((data || []) as { id: string; user_agent: string | null; last_seen_at: string }[]).map((s) => ({
    id: s.id,
    device: deviceName(s.user_agent),
    current: s.id === own,
    lastSeenAt: s.last_seen_at,
  }))
  return { enabled: true, sessions: sessions.sort((a, b) => Number(b.current) - Number(a.current)) }
})
