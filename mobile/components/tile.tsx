import { StyleSheet, Text, View } from "react-native"
import { PressableScale } from "@/components/ui/pressable-scale"
import { Image } from "expo-image"
import { Briefcase, Gift, GraduationCap, Send, ShoppingBasket, Sparkles, Utensils, type LucideIcon } from "lucide-react-native"
import { designColors } from "@ciuna/shared/design"
import { onestFor } from "@/lib/fonts"
import { colors, elevation, illustration, radius, space, type as typeSize } from "@/lib/theme"

/**
 * Service-line tile (Home grid), as in design-system/components/CustomerHome: 4:3 gradient artwork with a white
 * line icon, then title and one short line. Home always uses these drawn icons; Office image uploads are not shown.
 */
export type TileArt = { from: string; to: string; icon: LucideIcon }

export const TILE_ART: Record<string, TileArt> = {
  food: { ...illustration.tile.food, icon: Utensils },
  mart: { ...illustration.tile.mart, icon: ShoppingBasket },
  send: { ...illustration.tile.send, icon: Send },
  experts: { ...illustration.tile.experts, icon: GraduationCap },
  /** Hero slides (not tiles). */
  refer: { ...illustration.tile.refer, icon: Gift },
  pick: { ...illustration.tile.food, icon: Sparkles },
  offer: { ...illustration.tile.mart, icon: ShoppingBasket },
}

/** Art for a service-line slug. Unknown slugs get the neutral brown fallback. */
export function tileArtFor(slug: string): TileArt {
  const key = slug.trim().toLowerCase().replace(/_/g, "-")
  if (key === "send-money") return TILE_ART.send
  return TILE_ART[key] ?? { ...illustration.tile.fallback, icon: Briefcase }
}

/** Service-line tint, icon colour and shape from the design system (`--line-<name>`, `--line-<name>-text`). */
const LINE_TINT: Record<string, { bg: string; fg: string }> = {
  food: { bg: designColors.lineFood, fg: designColors.lineFoodText },
  mart: { bg: designColors.lineMart, fg: designColors.lineMartText },
  send: { bg: designColors.lineSend, fg: designColors.lineSendText },
  experts: { bg: designColors.lineExperts, fg: designColors.lineExpertsText },
  move: { bg: designColors.lineMove, fg: designColors.lineMoveText },
  home: { bg: designColors.lineHome, fg: designColors.lineHomeText },
}

function tintFor(slug: string) {
  const key = slug.trim().toLowerCase().replace(/_/g, "-")
  return LINE_TINT[key === "send-money" ? "send" : key] ?? { bg: colors.primaryTint, fg: colors.primaryText }
}

/** Home service tile (`ServiceTile` in the design): tinted 56px art, title 17/650, one line of subtext, white plate. */
export function Tile({
  title,
  description,
  iconUrl,
  slug,
  onPress,
  disabled,
}: {
  title: string
  description?: string | null
  iconUrl?: string | null
  slug?: string
  onPress?: () => void
  disabled?: boolean
}) {
  const art = tileArtFor(slug ?? "")
  const tint = tintFor(slug ?? "")
  const Icon = art.icon
  const inner = (
    <View style={styles.card}>
      <View style={[styles.art, { backgroundColor: tint.bg }]}>
        {iconUrl ? (
          <Image source={{ uri: iconUrl }} style={styles.artImage} contentFit="contain" />
        ) : (
          <Icon size={30} color={tint.fg} strokeWidth={1.6} />
        )}
      </View>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      {description ? (
        <Text style={styles.desc} numberOfLines={2}>
          {description}
        </Text>
      ) : null}
    </View>
  )
  if (!onPress || disabled) return inner
  return (
    <PressableScale onPress={onPress} haptics style={styles.press} accessibilityRole="button" accessibilityLabel={description ? `${title}. ${description}` : title}>
      {inner}
    </PressableScale>
  )
}

export function TileSkeleton() {
  return (
    <View style={[styles.card, styles.skeletonCard]}>
      <View style={[styles.art, { backgroundColor: colors.skeletonTrack }]} />
      <View style={[styles.bar, { width: "60%", height: 16 }]} />
      <View style={[styles.bar, { width: "85%", height: 12 }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  press: { minHeight: 48, flex: 1 },
  card: {
    flex: 1,
    minHeight: 148,
    gap: 2,
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    ...elevation.raised,
  },
  skeletonCard: { gap: 8, shadowOpacity: 0, elevation: 0 },
  art: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  artImage: { width: 40, height: 40 },
  bar: { borderRadius: 6, backgroundColor: colors.skeletonTrack },
  title: { fontSize: 17, lineHeight: 22, fontWeight: "600", color: colors.text, fontFamily: onestFor("600") },
  desc: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted, fontFamily: onestFor("500") },
})
