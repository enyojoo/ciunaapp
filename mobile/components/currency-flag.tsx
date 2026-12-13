import { StyleSheet, View } from "react-native"
import { FlagIcon, roundFlagFrame } from "@/components/flag-icon"
import { flagCountryForCurrency } from "@/lib/currency-flag-country"
import { colors } from "@/lib/theme"

/** Round currency flag via {@link flagCountryForCurrency} and [FlagCDN](https://flagcdn.com/). */
export function CurrencyFlag({
  code,
  flagSvg: _flagSvg,
  size = 20,
}: {
  code: string
  /** Ignored — flags come from FlagCDN; kept for call-site compatibility. */
  flagSvg?: string | null
  size?: number
}) {
  const country = flagCountryForCurrency(code)
  if (country) return <FlagIcon code={country} size={size} />
  return <View style={[styles.frame, roundFlagFrame(size), styles.placeholder]} />
}

const styles = StyleSheet.create({
  frame: { flexShrink: 0 },
  placeholder: { backgroundColor: colors.paper },
})