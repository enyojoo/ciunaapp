import { Redirect, useLocalSearchParams } from "expo-router"

/** Old address of the identity check. The page lives at /verification. */
export default function LegacyVerificationRedirect() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>()
  const q = returnTo ? `?returnTo=${encodeURIComponent(String(returnTo))}` : ""
  return <Redirect href={`/verification${q}` as never} />
}
