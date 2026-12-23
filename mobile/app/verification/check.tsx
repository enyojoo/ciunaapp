import { Redirect, useLocalSearchParams } from "expo-router"

/** Old Send/account address. Identity check lives on /verification. */
export default function LegacyVerificationCheckRedirect() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>()
  const q = returnTo ? `?returnTo=${encodeURIComponent(String(returnTo))}` : ""
  return <Redirect href={`/verification${q}` as never} />
}
