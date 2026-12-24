import { StyleSheet, Text, View } from "react-native"
import { Image } from "expo-image"
import { DesignIcon } from "@/components/ui/icon"
import { CurrencyFlag } from "@/components/currency-flag"
import { flagCountryForCurrency } from "@/lib/currency-flag-country"
import { colors, illustration } from "@/lib/theme"

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase()
}

/** Soft grounds for monograms. The name picks one, so a person keeps the same colour everywhere. */
const MONOGRAM = illustration.monogram

export function monogramColors(name: string) {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return MONOGRAM[h % MONOGRAM.length]!
}

/** Round photo, or initials on a soft per-name colour when there is none. */
/** Businesses are `square`; `verified` adds the green check for a verified expert or store. */
export function Avatar({ name, size = 56, uri, square, verified }: { name: string; size?: number; uri?: string | null; square?: boolean; verified?: boolean }) {
  const tone = monogramColors(name)
  const round = { width: size, height: size, borderRadius: square ? Math.min(10, size / 4) : size / 2 }
  const badge = Math.max(10, Math.round(size * 0.32))
  const face = (
    <View style={[styles.wrap, round, { backgroundColor: uri ? colors.fill : tone.bg }]} accessibilityLabel={name}>
      {uri ? (
        <Image source={{ uri }} style={round} contentFit="cover" transition={150} />
      ) : (
        <Text style={[styles.text, { fontSize: size * 0.38, color: tone.fg }]} maxFontSizeMultiplier={1}>
          {initials(name)}
        </Text>
      )}
    </View>
  )
  if (!verified) return face
  return (
    <View>
      {face}
      <View style={[styles.check, { width: badge, height: badge, borderRadius: badge / 2 }]}>
        <DesignIcon name="check" size={badge - 5} color={colors.surface} />
      </View>
    </View>
  )
}

/** Payout country flag when currency is known; otherwise {@link Avatar} initials. */
export function RecipientAvatar({
  name,
  currencyCode,
  size = 40,
}: {
  name: string
  currencyCode?: string | null
  size?: number
}) {
  const code = currencyCode?.trim().toUpperCase()
  if (code && flagCountryForCurrency(code)) {
    return <CurrencyFlag code={code} size={size} />
  }
  return <Avatar name={name} size={size} />
}

const styles = StyleSheet.create({
  check: { position: "absolute", right: -2, bottom: -2, backgroundColor: colors.success, borderWidth: 1.5, borderColor: colors.surface, alignItems: "center", justifyContent: "center" },
  wrap: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  text: { fontWeight: "700" },
})
