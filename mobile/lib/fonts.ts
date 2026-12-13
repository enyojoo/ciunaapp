import type { TextStyle } from "react-native"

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

const ONEST_FAMILIES = new Set<string>(Object.values(onest))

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

export function isOnestFamily(family: string | undefined): boolean {
  return Boolean(family && ONEST_FAMILIES.has(family))
}

/** Design-system text: static Onest file + `fontWeight: normal` (required on Android). */
export function onestTextStyle(weight: string | number | undefined): Pick<TextStyle, "fontFamily" | "fontWeight"> {
  return { fontFamily: onestFor(weight), fontWeight: "normal" }
}

type FlatTextStyle = {
  fontFamily?: string
  fontWeight?: string | number
}

/** Resolve Onest face from a flattened style; null means leave the caller's font alone (Courier, etc.). */
export function onestOverrideFromStyle(flat: FlatTextStyle | undefined): Pick<TextStyle, "fontFamily" | "fontWeight"> | null {
  const family = flat?.fontFamily
  if (family && !isOnestFamily(family)) return null
  return { fontFamily: family ?? onestFor(flat?.fontWeight), fontWeight: "normal" }
}

type Patchable = { render?: (props: Record<string, unknown>, ref: unknown) => unknown; __onest?: boolean }

/**
 * Makes Onest the default face for every `Text` and `TextInput`, mapping `fontWeight` to the static files and forcing
 * `fontWeight: normal` whenever Onest is used (including styles that already set `fontFamily`). Call once before the
 * first render.
 */
export function installOnestEverywhere(): void {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, TextInput, StyleSheet } = require("react-native") as typeof import("react-native")
  for (const Comp of [Text, TextInput] as unknown as Patchable[]) {
    if (!Comp || Comp.__onest || typeof Comp.render !== "function") continue
    const original = Comp.render
    Comp.render = function patched(props: Record<string, unknown>, ref: unknown) {
      const flat = StyleSheet.flatten(props.style as never) as FlatTextStyle | undefined
      const override = onestOverrideFromStyle(flat)
      if (!override) return original.call(this, props, ref)
      return original.call(this, { ...props, style: [props.style, override] }, ref)
    }
    Comp.__onest = true
  }
}