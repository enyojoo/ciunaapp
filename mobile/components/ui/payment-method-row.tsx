import { type ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { AppText } from "@/components/ui/app-text"
import { DesignIcon } from "@/components/ui/icon"
import { PressableScale } from "@/components/ui/pressable-scale"
import { colors, radius, space } from "@/lib/theme"

/** `cn-pay`: tappable pay rail with ink border when selected and a radio mark. */
export function PaymentMethodRow({
  title,
  subtitle,
  leading,
  leadingFill,
  selected,
  onPress,
  accessibilityLabel,
}: {
  title: string
  subtitle?: string
  leading: ReactNode
  /** Logo fills the 40×40 well (e.g. SBP mark). */
  leadingFill?: boolean
  selected?: boolean
  onPress?: () => void
  accessibilityLabel?: string
}) {
  const body = (
    <>
      <View style={[styles.leading, leadingFill && styles.leadingFill]}>{leading}</View>
      <View style={styles.main}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="meta" tone="muted" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <DesignIcon name="check" size={14} color={colors.onPrimary} /> : null}
      </View>
    </>
  )
  if (!onPress) {
    return <View style={[styles.row, selected && styles.rowSelected]}>{body}</View>
  }
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.99}
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? title}
      style={[styles.row, selected && styles.rowSelected]}
    >
      {body}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: space.lg,
    borderRadius: radius.row,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  rowSelected: { borderColor: colors.text },
  leading: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.fill,
    overflow: "hidden",
  },
  leadingFill: { position: "relative", padding: 0, backgroundColor: colors.surface },
  main: { flex: 1, minWidth: 0, gap: 2 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { backgroundColor: colors.text, borderColor: colors.text },
})