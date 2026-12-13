import { Pressable, StyleSheet, Text, View } from "react-native"
import { ChevronDown } from "lucide-react-native"
import { CurrencyFlag } from "@/components/currency-flag"
import type { CurrencyRow } from "@/lib/types"
import { colors, radius, type as typeSize } from "@/lib/theme"

export function SendCurrencyChip({
  code,
  currencies,
  onPress,
  accessibilityLabel,
}: {
  code: string
  currencies: CurrencyRow[]
  onPress: () => void
  accessibilityLabel?: string
}) {
  const row = currencies.find((c) => c.code === code)
  return (
    <Pressable
      onPress={onPress}
      style={styles.chip}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || code}
    >
      <CurrencyFlag code={code} flagSvg={row?.flag_svg} size={22} />
      <Text style={styles.code}>{code}</Text>
      <ChevronDown size={16} color={colors.muted} strokeWidth={2.2} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  code: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
})