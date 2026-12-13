import { Image } from "expo-image"
import { useState } from "react"
import { StyleSheet, View, type ViewStyle } from "react-native"
import { flagCdnPngUrl } from "@/lib/flagcdn"
import { colors } from "@/lib/theme"

/** Design-system flag: circle mask, hairline ring, image fills with cover. */
export function roundFlagFrame(size: number): ViewStyle {
  return {
    width: size,
    height: size,
    borderRadius: size / 2,
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  }
}

/** Country flag (ISO 3166-1 alpha-2) from FlagCDN. */
export function RoundFlag({
  iso2,
  size = 20,
  accessibilityLabel,
}: {
  iso2: string
  size?: number
  accessibilityLabel?: string
}) {
  const [failed, setFailed] = useState(false)
  const uri = flagCdnPngUrl(iso2, size)
  const frame = [styles.frame, roundFlagFrame(size)]
  if (!uri || failed) return <View style={[...frame, styles.placeholder]} />
  return (
    <View style={frame} accessibilityLabel={accessibilityLabel} accessibilityRole="image">
      <Image
        source={{ uri }}
        style={{ width: size, height: size }}
        contentFit="cover"
        recyclingKey={uri}
        onError={() => setFailed(true)}
      />
    </View>
  )
}

/** Renders a country flag by ISO alpha-2 code. */
export function FlagIcon({ code, size = 20 }: { code?: string | null; size?: number }) {
  if (!code?.trim()) return <View style={[styles.frame, roundFlagFrame(size), styles.placeholder]} />
  return <RoundFlag iso2={code} size={size} accessibilityLabel={`${code.toUpperCase()} flag`} />
}

const styles = StyleSheet.create({
  frame: { flexShrink: 0 },
  placeholder: { backgroundColor: colors.paper },
})