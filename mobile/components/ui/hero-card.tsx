import { type ReactNode } from "react"
import { StyleSheet, View, type ViewStyle } from "react-native"
import { designColors } from "@ciuna/shared/design"
import { AppText } from "@/components/ui/app-text"
import { radius, space } from "@/lib/theme"

/** Dark hero plate (`cn-hero`): one per screen for totals on Send review, pay, and order status. */
export function HeroCard({ eyebrow, children, style }: { eyebrow?: string; children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.card, style]}>
      {eyebrow ? (
        <AppText variant="caption" style={styles.eyebrow}>
          {eyebrow.toUpperCase()}
        </AppText>
      ) : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: designColors.hero,
    borderRadius: radius.hero,
    padding: space.xl,
    overflow: "hidden",
  },
  eyebrow: {
    color: designColors.onHeroMuted,
    letterSpacing: 0.48,
    marginBottom: space.sm,
  },
})