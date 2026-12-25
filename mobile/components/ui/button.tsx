import { type ReactNode } from "react"
import { ActivityIndicator, StyleSheet, View } from "react-native"
import type { Href } from "expo-router"
import { AppText } from "@/components/ui/app-text"
import { PressableScale } from "@/components/ui/pressable-scale"
import { onestFor } from "@/lib/fonts"
import { colors, radius, space } from "@/lib/theme"

export type ButtonVariant = "primary" | "ink" | "secondary" | "quiet" | "tinted" | "ghost" | "destructive" | "dangerGhost"
export type ButtonSize = "sm" | "md" | "lg"

const HEIGHT: Record<ButtonSize, number> = { sm: 36, md: space.tap, lg: 52 }

/**
 * The one button. Primary is the single orange action on a screen; ink is the dark second action; quiet is a soft neutral fill; secondary is outlined; tinted is a soft
 * orange for secondary emphasis; ghost is text only; destructive is for irreversible actions; dangerGhost is red text only. Busy keeps the
 * label width so the layout does not jump. `md` is the 48 pt touch target.
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  leading,
  busy,
  disabled,
  fullWidth = true,
  haptics = true,
  accessibilityHint,
  prefetch,
}: {
  label: string
  onPress?: () => void
  variant?: ButtonVariant
  size?: ButtonSize
  leading?: ReactNode
  busy?: boolean
  disabled?: boolean
  fullWidth?: boolean
  haptics?: boolean
  accessibilityHint?: string
  prefetch?: string | Href | null
}) {
  const dimmed = disabled || busy
  // A disabled filled button turns neutral (grey fill, muted label) so it never reads as a faded call to action.
  // Busy keeps its colours: the action is running, not unavailable.
  const neutral = disabled && !busy && (variant === "primary" || variant === "ink" || variant === "destructive")
  const fg = neutral ? colors.muted : FG[variant]
  return (
    <PressableScale
      prefetch={prefetch}
      onPress={onPress}
      disabled={dimmed}
      haptics={haptics && variant !== "ghost" && variant !== "dangerGhost"}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(dimmed), busy: Boolean(busy) }}
      style={[styles.base, { minHeight: HEIGHT[size] }, size === "lg" && styles.lgRadius, size === "sm" && styles.smPad, fullWidth ? styles.full : styles.hug, neutral ? styles.neutral : BG[variant], dimmed && !neutral && styles.dimmed]}
    >
      {busy ? <ActivityIndicator color={fg} /> : null}
      <View style={[styles.content, busy && styles.hidden]}>
        {leading}
        <AppText variant={size === "sm" ? "meta" : "bodyStrong"} style={[{ color: fg, fontWeight: "600", fontFamily: onestFor("600") }, size === "lg" ? styles.labelLg : styles.labelMd, styles.label]}>
          {label}
        </AppText>
      </View>
    </PressableScale>
  )
}

const FG: Record<ButtonVariant, string> = {
  primary: colors.onPrimary,
  ink: colors.onSelected,
  secondary: colors.text,
  quiet: colors.text,
  tinted: colors.primaryText,
  ghost: colors.primaryText,
  destructive: colors.onPrimary,
  dangerGhost: colors.dangerText,
}

const BG = StyleSheet.create({
  primary: { backgroundColor: colors.primary },
  ink: { backgroundColor: colors.selected },
  quiet: { backgroundColor: colors.fill },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.inputEdge },
  tinted: { backgroundColor: colors.primaryTint },
  ghost: { backgroundColor: "transparent" },
  destructive: { backgroundColor: colors.danger },
  dangerGhost: { backgroundColor: "transparent" },
})

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.control,
    paddingHorizontal: space.xl,
  },
  smPad: { paddingHorizontal: 14 },
  lgRadius: { borderRadius: 16 },
  full: { width: "100%" },
  hug: { alignSelf: "flex-start" },
  content: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm },
  label: { flexShrink: 1, textAlign: "center" },
  labelMd: { fontSize: 15, lineHeight: 20 },
  labelLg: { fontSize: 16, lineHeight: 20 },
  hidden: { position: "absolute", opacity: 0 },
  dimmed: { opacity: 0.5 },
  neutral: { backgroundColor: colors.fill },
})
