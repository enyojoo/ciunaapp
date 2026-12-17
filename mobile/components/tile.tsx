import { StyleSheet, Text, View } from "react-native"
import { PressableScale } from "@/components/ui/pressable-scale"
import { Image } from "expo-image"
import { Briefcase, Gift, House, Truck, GraduationCap, Send, ShoppingBasket, Sparkles, Utensils, type LucideIcon } from "lucide-react-native"
import { DesignIcon } from "@/components/ui/icon"
import type { DesignIconName } from "@/components/ui/design-icon-paths"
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
  move: { ...illustration.tile.fallback, icon: Truck },
  home: { ...illustration.tile.fallback, icon: House },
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

/** Design icon for a service line (`ServiceTile` icon in the design). */
const LINE_ICON: Record<string, DesignIconName> = { food: "food", mart: "bag", send: "send", experts: "expert", move: "truck", home: "home" }

function lineIconFor(slug: string): DesignIconName | null {
  const key = slug.trim().toLowerCase().replace(/_/g, "-")
  return LINE_ICON[key === "send-money" ? "send" : key] ?? null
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
  prefetch,
  disabled,
  soon,
}: {
  title: string
  description?: string | null
  iconUrl?: string | null
  slug?: string
  onPress?: () => void
  prefetch?: string | null
  disabled?: boolean
  /** Badge text for a line that is not open yet: the tile shows dashed and quiet and does nothing. */
  soon?: string
}) {
  const art = tileArtFor(slug ?? "")
  const tint = tintFor(slug ?? "")
  const lineIcon = lineIconFor(slug ?? "")
  const Icon = art.icon
  const inner = (
    <View style={[styles.card, soon ? styles.soonCard : null]}>
      <View style={[styles.art, { backgroundColor: tint.bg }]}>
        {iconUrl ? (
          <Image source={{ uri: iconUrl }} style={styles.artImage} contentFit="contain" />
        ) : (
          lineIcon ? <DesignIcon name={lineIcon} size={30} color={tint.fg} strokeWidth={1.6} /> : <Icon size={30} color={tint.fg} strokeWidth={1.6} />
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
      {soon ? (
        <View style={styles.soonBadge}>
          <Text style={styles.soonText}>{soon}</Text>
        </View>
      ) : null}
    </View>
  )
  if (!onPress || disabled || soon) return inner
  return (
    <PressableScale prefetch={prefetch} onPress={onPress} haptics style={styles.press} accessibilityRole="button" accessibilityLabel={description ? `${title}. ${description}` : title}>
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
  soonCard: { backgroundColor: "transparent", borderWidth: 1, borderStyle: "dashed", borderColor: colors.inputEdge, shadowOpacity: 0, elevation: 0, boxShadow: undefined } as object,
  soonBadge: { position: "absolute", top: 12, right: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: colors.fill },
  soonText: { fontSize: 11, fontWeight: "700", color: colors.muted },
  skeletonCard: { gap: 8, shadowOpacity: 0, elevation: 0 },
  art: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  artImage: { width: 40, height: 40 },
  bar: { borderRadius: 6, backgroundColor: colors.skeletonTrack },
  title: { fontSize: 17, lineHeight: 22, fontWeight: "600", color: colors.text, fontFamily: onestFor("600") },
  desc: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted, fontFamily: onestFor("500") },
})
