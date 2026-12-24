import { Pressable, StyleSheet, Text } from "react-native"
import { CurrencyFlag } from "@/components/currency-flag"
import { DesignIcon } from "@/components/ui/icon"
import { onestFor } from "@/lib/fonts"
import type { CurrencyRow } from "@/lib/types"
import { colors } from "@/lib/theme"

/** The design's currency picker button: flag, code, chevron. Without `enabled` it is a label with no chevron. */
export function CurrencyPill({ code, currencies, enabled = true, onPress, label }: { code: string; currencies: CurrencyRow[]; enabled?: boolean; onPress: () => void; label: string }) {
  const row = currencies.find((c) => c.code === code)
  return (
    <Pressable onPress={enabled ? onPress : undefined} disabled={!enabled} accessibilityRole="button" accessibilityLabel={`${label} ${code}`} style={styles.pill} hitSlop={4}>
      <CurrencyFlag code={code} flagSvg={row?.flag_svg} size={22} />
      <Text style={styles.code}>{code}</Text>
      {enabled ? <DesignIcon name="down" size={16} color={colors.text} /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 8, height: 40, paddingLeft: 8, paddingRight: 10, borderRadius: 99, backgroundColor: colors.fill },
  code: { fontSize: 15, fontWeight: "normal", color: colors.text, fontFamily: onestFor("700") },
})
