import { Redirect, useLocalSearchParams } from "expo-router"

/** The old address of the identity check, kept so links and older app builds still work. The page lives at /verification/check. */
export default function LegacyVerificationRedirect() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>()
  return <Redirect href={(returnTo ? `/verification/check?returnTo=${encodeURIComponent(String(returnTo))}` : "/verification/check") as never} />
}
