import { Platform } from "react-native"
import { colors, motion } from "@/lib/theme"

/**
 * Shared stack motion. Native keeps a short push; web fades so a CSS slide does not hitch
 * over a large JS chunk. Duration matches the design tokens.
 */
export const stackMotion = {
  headerShown: false,
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
  animation: Platform.select({
    ios: "slide_from_right" as const,
    android: "fade_from_bottom" as const,
    default: "fade" as const,
  }),
  animationDuration: Platform.OS === "web" ? motion.fastMs : motion.normalMs,
  contentStyle: { backgroundColor: colors.paper },
  freezeOnBlur: true,
}

export const tabMotion = {
  headerShown: false,
  animation: Platform.OS === "web" ? ("none" as const) : ("fade" as const),
  freezeOnBlur: true,
  lazy: false,
}
