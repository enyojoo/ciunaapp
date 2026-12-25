import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native"
import { Icon, type IconName } from "@/components/ui/icon"
import { PressableScale } from "@/components/ui/pressable-scale"
import { colors, radius, type as typeSize } from "@/lib/theme"

/**
 * The pill in the header of Food, Mart and Experts that opens a searchable sheet (city, community). It is as wide as its
 * words; when two long choices meet on a narrow phone both shorten with an ellipsis, and the sheet shows the full name.
 */
export function HeaderPill({ icon, label, accessibilityLabel, onPress }: { icon: IconName; label: string; accessibilityLabel: string; onPress: () => void }) {
  // The narrowest phones have no room for the arrow beside two pills and the cart.
  const tight = useWindowDimensions().width < 360
  return (
    <PressableScale onPress={onPress} haptics scaleTo={0.96} accessibilityRole="button" accessibilityLabel={accessibilityLabel} hitSlop={6} style={[styles.pill, tight && styles.tight]}>
      <Icon name={icon} size={16} color={colors.text} strokeWidth={2.2} />
      <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
      {tight ? null : <Icon name="down" size={14} color={colors.muted} strokeWidth={2.4} />}
    </PressableScale>
  )
}

/** One choice in the sheet, with an optional second line and a check when chosen. */
export function PickerRow({ label, sub, selected, onPress }: { label: string; sub?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }} style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, selected && styles.rowLabelOn]}>{label}</Text>
        {sub ? <Text style={{ fontSize: 13, color: colors.muted }}>{sub}</Text> : null}
      </View>
      {selected ? <Icon name="check" size={20} color={colors.primary} strokeWidth={2.4} /> : <View style={styles.checkSpace} />}
    </Pressable>
  )
}

/** Shown when the search finds nothing. */
export function PickerEmpty({ title, clear, onClear }: { title: string; clear: string; onClear: () => void }) {
  return (
    <View>
      <Text style={styles.empty}>{title}</Text>
      <Pressable onPress={onClear} accessibilityRole="button" hitSlop={8}>
        <Text style={[styles.empty, { color: colors.primary, fontWeight: "600" }]}>{clear}</Text>
      </Pressable>
    </View>
  )
}

export const pickerStyles = StyleSheet.create({
  hint: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted, marginBottom: 12 },
  section: { marginTop: 16, marginBottom: 4, fontSize: typeSize.caption, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase", color: colors.muted },
})

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 36,
    flexShrink: 1,
    minWidth: 0,
    paddingHorizontal: 10,
    marginRight: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tight: { paddingHorizontal: 8, gap: 4 },
  label: { flexShrink: 1, minWidth: 0, fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
  empty: { paddingVertical: 12, fontSize: typeSize.body, color: colors.muted },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowLabel: { fontSize: typeSize.body, color: colors.text },
  rowLabelOn: { fontWeight: "700" },
  checkSpace: { width: 20 },
})
