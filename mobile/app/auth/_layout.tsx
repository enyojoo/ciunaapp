import { Stack } from "expo-router"
import { stackMotion } from "@/lib/stack-motion"
import { AUTH_WARM_ROUTES, useWarmRoutes } from "@/lib/use-warm-routes"

export default function AuthLayout() {
  useWarmRoutes(AUTH_WARM_ROUTES)
  return <Stack screenOptions={stackMotion} />
}
