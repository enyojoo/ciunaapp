import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native"
import { colors, radius, shadows, type as typeSize } from "@/lib/theme"

/**
 * Two to four views of the same content (design card Segmented). Five or more options use chips instead. Labels wrap
 * rather than being cut off; `dot` marks a view with something unread.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  style,
}: {
  options: { id: T; label: string; dot?: boolean }[]
  value: T
  onChange: (id: T) => void
  ariaLabel?: string
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[styles.track, style]} accessibilityRole="tablist" accessibilityLabel={ariaLabel}>
      {options.map((o) => {
        const on = o.id === value
        return (
          <Pressable key={o.id} onPress={() => onChange(o.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.item, on && styles.itemOn]}>
            <Text style={[styles.label, on && styles.labelOn]}>{o.label}</Text>
            {o.dot ? <View style={styles.dot} /> : null}
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  track: { flexDirection: "row", padding: 3, gap: 2, borderRadius: radius.row, backgroundColor: colors.cardEdge },
  item: { flexGrow: 1, flexBasis: "auto", flexShrink: 1, minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.row - 3 },
  itemOn: { backgroundColor: colors.surface, ...shadows.face },
  label: { flexShrink: 1, textAlign: "center", fontSize: typeSize.meta, fontWeight: "600", color: colors.muted },
  labelOn: { color: colors.text },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
})
