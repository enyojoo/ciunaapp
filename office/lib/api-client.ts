import { supabase } from "./supabase"
import { PENDING_EVENT, isPendingApproval } from "./pending-approval"

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3002"

/** Join base URL (may end with `/`) and path (should start with `/`) without `//` before the path. */
function joinApiUrl(path: string): string {
  if (path.startsWith("http")) return path
  const base = API_URL.replace(/\/+$/, "")
  const p = path.startsWith("/") ? path : `/${path}`
  return `${base}${p}`
}

export async function officeFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const url = joinApiUrl(path)
  const headers = new Headers(options.headers || {})

  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json")
  }

  const { data: { session } } = await supabase.auth.getSession()
  if (session?.access_token) {
    headers.set("Authorization", `Bearer ${session.access_token}`)
  }

  const fetchOptions: RequestInit = {
    ...options,
    headers,
    credentials: "omit",
  }

  const res = await fetch(url, fetchOptions)
  // An authenticator was added since this session started: refresh what the session knows and ask for the code.
  if (res.status === 403 && typeof window !== "undefined") {
    const body = await res.clone().json().catch(() => null)
    if (body?.errorCode === "TWO_STEP_NEEDED") {
      await supabase.auth.refreshSession()
      window.location.assign("/auth/login")
    }
  }
  const method = (options.method || "GET").toUpperCase()
  if (res.ok && method !== "GET" && typeof window !== "undefined") {
    void res.clone().json().then((d) => { if (isPendingApproval(d)) window.dispatchEvent(new Event(PENDING_EVENT)) }).catch(() => {})
  }
  return res
}
