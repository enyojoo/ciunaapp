import { useEffect } from "react"
import type { Href } from "expo-router"
import { schedulePrefetch } from "@/lib/prefetch-route"

/** Signed-out hops: Welcome, sign in, create account, forgot password. */
export const AUTH_WARM_ROUTES = ["/auth/login", "/auth/register", "/auth/forgot-password"] as const

/** Tab roots: keep these warm so the docked bar never waits on a first bundle. */
export const APP_TAB_ROUTES = ["/(app)/hub", "/activities", "/inbox", "/more"] as const

/** Destinations from Home tiles and the header. */
export const HOME_WARM_ROUTES = [
  "/search",
  "/send",
  "/hub/food",
  "/hub/mart",
  "/experts",
  "/referrals",
  "/profile",
  "/activities",
] as const

export const ACCOUNT_WARM_ROUTES = [
  "/profile",
  "/verification",
  "/recipients",
  "/limits",
  "/notifications",
  "/security",
  "/favourites",
  "/support",
  "/referrals",
  "/legal",
] as const

/** Prefetch `hrefs` shortly after this screen is focused/mounted. Pass a stable array. */
export function useWarmRoutes(hrefs: readonly (string | Href)[], enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    return schedulePrefetch(hrefs)
  }, [enabled, hrefs])
}
