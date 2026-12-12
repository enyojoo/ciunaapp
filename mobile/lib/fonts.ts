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

type Patchable = { render?: (props: Record<string, unknown>, ref: unknown) => unknown; __onest?: boolean }

/**
 * Makes Onest the default face for every `Text` and `TextInput`, picking the static weight from `fontWeight`. A style
 * that already names a `fontFamily` (AppText, mono figures) is left alone. Call once, before the first render.
 * Without this, any raw `Text` falls back to the system font and the app drifts from the design system.
 */
export function installOnestEverywhere(): void {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, TextInput, StyleSheet } = require("react-native") as typeof import("react-native")
  for (const Comp of [Text, TextInput] as unknown as Patchable[]) {
    if (!Comp || Comp.__onest || typeof Comp.render !== "function") continue
    const original = Comp.render
    Comp.render = function patched(props: Record<string, unknown>, ref: unknown) {
      const flat = StyleSheet.flatten(props.style as never) as { fontFamily?: string; fontWeight?: string | number } | undefined
      if (flat?.fontFamily) return original.call(this, props, ref)
      // The resolved family and weight go last so they win over a bare `fontWeight` in the caller's style.
      return original.call(this, { ...props, style: [props.style, { fontFamily: onestFor(flat?.fontWeight), fontWeight: "normal" }] }, ref)
    }
    Comp.__onest = true
  }
}
