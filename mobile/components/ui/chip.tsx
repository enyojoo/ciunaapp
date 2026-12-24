import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native"
import { AppText } from "@/components/ui/app-text"
import { Icon, type IconName } from "@/components/ui/icon"
import { CurrencyFlag } from "@/components/currency-flag"
import { PressableScale } from "@/components/ui/pressable-scale"
import { haptic } from "@/lib/haptics"
import { colors, radius, space } from "@/lib/theme"

/** Single-choice pill. The selected chip is the only filled one (ink, not orange); selection gives a tick of haptic. */
export function Chip({ label, selected, onPress, count, icon, flag }: { label: string; selected?: boolean; onPress?: () => void; count?: number; icon?: IconName; /** Currency code whose flag leads the chip. */ flag?: string }) {
  return (
    <PressableScale
      onPress={() => {
        haptic.selection()
        onPress?.()
      }}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[styles.chip, selected && styles.on]}
    >
      {flag ? <CurrencyFlag code={flag} size={18} /> : null}
      {icon ? <Icon name={icon} size={16} color={selected ? colors.onSelected : colors.text} /> : null}
      <AppText variant="label" tone={selected ? "onSelected" : "default"}>
        {count != null ? `${label} · ${count}` : label}
      </AppText>
    </PressableScale>
  )
}

export type ChipOption<T extends string> = { id: T; label: string; count?: number; icon?: IconName; flag?: string }

/** Horizontal row of chips. Bleeds to the screen edge when the parent has page padding (pass `inset`). */
export function ChipRow<T extends string>({
  options,
  value,
  onChange,
  inset = space.gutter,
  accessibilityLabel,
}: {
  options: ChipOption<T>[]
  value: T
  onChange: (id: T) => void
  /** Horizontal padding inside the scroller so the first chip lines up with the page gutter. */
  inset?: number
  accessibilityLabel?: string
}) {
  // At large text sizes the chips wrap onto more lines instead of scrolling out of sight (MobileLargeText).
  const wrap = useWindowDimensions().fontScale > 1.35
  if (wrap) {
    return (
      <View style={[styles.row, styles.wrapped, { paddingHorizontal: inset }]} accessibilityLabel={accessibilityLabel}>
        {options.map((o) => (
          <Chip key={o.id} label={o.label} count={o.count} icon={o.icon} flag={o.flag} selected={o.id === value} onPress={() => onChange(o.id)} />
        ))}
      </View>
    )
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: inset }]} accessibilityLabel={accessibilityLabel}>
      {options.map((o) => (
        <Chip key={o.id} label={o.label} count={o.count} icon={o.icon} flag={o.flag} selected={o.id === value} onPress={() => onChange(o.id)} />
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  row: { gap: space.sm, paddingVertical: space.xs },
  wrapped: { flexDirection: "row", flexWrap: "wrap" },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.inputEdge,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  on: { backgroundColor: colors.selected, borderColor: colors.selected },
})
