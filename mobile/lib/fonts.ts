/**
 * Onest, the Ciuna typeface (Latin and Cyrillic). Four static weights, because React Native picks a face by family
 * name, not by `fontWeight`. Keep the names in `fontFiles` and `onest` in step. System fonts stay as the fallback for
 * scripts Onest does not cover.
 */
export const onest = {
  regular: "Onest_400Regular",
  medium: "Onest_500Medium",
  semibold: "Onest_600SemiBold",
  bold: "Onest_700Bold",
} as const

/** Pass to `useFonts` once, in the root layout. */
export const fontFiles = {
  [onest.regular]: require("../assets/fonts/Onest_400Regular.ttf"),
  [onest.medium]: require("../assets/fonts/Onest_500Medium.ttf"),
  [onest.semibold]: require("../assets/fonts/Onest_600SemiBold.ttf"),
  [onest.bold]: require("../assets/fonts/Onest_700Bold.ttf"),
}

/** The family for a numeric weight; anything unlisted falls back to regular. */
export function onestFor(weight: string | number | undefined): string {
  const w = String(weight ?? "400")
  if (w === "700" || w === "800" || w === "900" || w === "bold") return onest.bold
  if (w === "600") return onest.semibold
  if (w === "500") return onest.medium
  return onest.regular
}
