import { useGridCellWidth } from "@/components/catalog-grid"
import { Highlighted } from "@/components/highlight"
import { PressableScale } from "@/components/ui/pressable-scale"
import { hubMarketplaceVendorPath } from "@/lib/hub"
import { StyleSheet, Text, View } from "react-native"
import { Image } from "expo-image"
import { MapPin, Star } from "lucide-react-native"
import { VerifiedBadge } from "@/components/verified-badge"
import { LinearGradient } from "expo-linear-gradient"
import { tileArtFor } from "@/components/tile"
import { useTranslation } from "react-i18next"
import { storeOpenLine } from "@/lib/store-hours"
import { formatCardPrice } from "@/lib/money"
import { colors, radius, shadow, type as typeSize } from "@/lib/theme"
import { FavouriteHeart } from "@/components/favourite-heart"
import { RatingStars } from "@/components/rating-stars"
import type { HubVendor } from "@/lib/types"

export function StoreChip({
  vendor,
  onPress,
}: {
  vendor: HubVendor
  onPress: () => void
}) {
  const { t } = useTranslation("app")
  const href = hubMarketplaceVendorPath(vendor.service_line_slug || "food", vendor.slug)
  return (
    <View style={styles.stripHit}>
      <PressableScale prefetch={href} onPress={onPress} accessibilityRole="button" accessibilityLabel={vendor.name}>
        <StoreFace vendor={vendor} verifiedLabel={t("hub.verifiedVendor", { defaultValue: "Verified vendor" })} compact />
      </PressableScale>
      <FavouriteHeart type="vendor" id={vendor.id} />
    </View>
  )
}

export function StoreGridCard({
  vendor,
  onPress,
  rail,
}: {
  vendor: HubVendor
  onPress: () => void
  /** A fixed-width card for a sideways row (Mart home) instead of a grid cell. */
  rail?: boolean
}) {
  const { t } = useTranslation("app")
  const href = hubMarketplaceVendorPath(vendor.service_line_slug || "food", vendor.slug)
  const cell = useGridCellWidth()
  return (
    <View style={rail ? styles.railHit : [styles.gridHit, cell ? { width: cell } : null]}>
      <PressableScale prefetch={href} onPress={onPress} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={vendor.name}>
        <StoreFace vendor={vendor} verifiedLabel={t("hub.verifiedVendor", { defaultValue: "Verified vendor" })} showLocation />
      </PressableScale>
      <FavouriteHeart type="vendor" id={vendor.id} />
    </View>
  )
}

export function StoreChipSkeleton() {
  return <View style={[styles.stripHit, styles.stripSkeleton]} />
}

export function StoreGridSkeleton() {
  const cell = useGridCellWidth()
  return <View style={[styles.gridHit, styles.gridSkeleton, cell ? { width: cell } : null]} />
}

function StoreFace({
  vendor,
  verifiedLabel,
  compact,
  showLocation,
}: {
  vendor: HubVendor
  verifiedLabel: string
  compact?: boolean
  showLocation?: boolean
}) {
  const { t, i18n } = useTranslation("app")
  const art = tileArtFor(vendor.service_line_slug || "food")
  const loc = (vendor.location || "").trim()
  const count = Number(vendor.rating_count ?? 0)
  const avg = Number(vendor.rating_avg ?? 0)
  const rated = count > 0 && Number.isFinite(avg)
  const closed = Boolean(vendor.hours_configured) && vendor.is_open === false
  const bio = (vendor.short_bio || "").trim()
  const fee = vendor.delivery_fee_from
  const eta =
    vendor.delivery_eta_min && vendor.delivery_eta_max
      ? t("hub.store.etaRange", { min: vendor.delivery_eta_min, max: vendor.delivery_eta_max, defaultValue: "{{min}}–{{max}} min" })
      : null
  // Delivery fee and time when the store has zones; delivery on request when the seller arranges a carrier; otherwise pickup only.
  const fulfil =
    Number(vendor.delivery_zone_count ?? 0) > 0
      ? [
          fee != null
            ? t("hub.store.deliveryFee", { fee: formatCardPrice(fee, vendor.delivery_fee_currency), defaultValue: "Delivery from {{fee}}" })
            : t("hub.store.delivers", { defaultValue: "Delivery" }),
          eta,
        ]
          .filter(Boolean)
          .join(" · ")
      : vendor.delivery_requests
        ? (vendor.pickup_point_count ?? 0) > 0
          ? [t("hub.store.pickup", { defaultValue: "Pickup" }), t("hub.store.deliveryOnRequest", { defaultValue: "Delivery on request" })].join(" · ")
          : t("hub.store.deliveryOnRequest", { defaultValue: "Delivery on request" })
        : vendor.pickup_location || (vendor.pickup_point_count ?? 0) > 0
          ? t("hub.store.pickupOnly", { defaultValue: "Pickup only" })
          : null
  if (!compact) {
    // MobileCatalog compact store card: 4:3 picture, name and tick, star and rating, then how it gets orders to you.
    return (
      <View style={styles.dCard}>
        <View style={styles.dMedia}>
          {vendor.cover_url ? (
            <Image source={{ uri: vendor.cover_url }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <LinearGradient colors={[art.from, art.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          )}
          {closed ? <View style={styles.closedShade} pointerEvents="none" /> : null}
          {closed ? (
            <View style={styles.closedChipWrap}>
              <View style={styles.closedChip}>
                <Text style={styles.closedText} numberOfLines={1}>{(storeOpenLine(vendor, t, i18n.language)?.text) || t("hub.store.closed", { defaultValue: "Closed" })}</Text>
              </View>
            </View>
          ) : eta ? (
            <View style={styles.etaChip}>
              <Text style={styles.closedText}>{eta}</Text>
            </View>
          ) : null}
        <View style={styles.dLogo}>
          {vendor.photo_url ? (
            <Image source={{ uri: vendor.photo_url }} style={styles.logo} contentFit="cover" />
          ) : (
            <Text style={styles.logoInitial}>{(vendor.name.trim().charAt(0) || "?").toUpperCase()}</Text>
          )}
        </View>
        </View>
        <View style={styles.dBody}>
          <View style={styles.nameRow}>
            <Highlighted style={styles.dName} numberOfLines={1} ellipsizeMode="tail" text={vendor.name} />
            {vendor.is_verified ? <VerifiedBadge size={14} label={vendor.verification_tier === 2 ? undefined : verifiedLabel} tier={vendor.verification_tier} /> : null}
          </View>
          {rated ? (
            <View style={styles.ratingRow}>
              <Star size={12} color={colors.warningText} fill={colors.warningText} strokeWidth={0} />
              <Text style={styles.rating}>{avg.toFixed(1)}</Text>
            </View>
          ) : null}
          {fulfil ? (
            <Text style={styles.rating} numberOfLines={2}>
              {fulfil}
            </Text>
          ) : null}
        </View>
      </View>
    )
  }
  return (
    <View style={[styles.card, compact ? styles.cardRail : styles.cardGrid]}>
      {/* Cover: the line's art, the design's stand-in until stores upload covers. */}
      <View style={[styles.cover, compact ? styles.coverRail : styles.coverGrid]}>
        {vendor.cover_url ? (
          <Image source={{ uri: vendor.cover_url }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <LinearGradient colors={[art.from, art.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        )}
        {closed ? (
          <>
            <View style={styles.closedShade} pointerEvents="none" />
            <View style={styles.closedChipWrap}>
              <View style={styles.closedChip}>
                <Text style={styles.closedText} numberOfLines={1}>{(storeOpenLine(vendor, t, i18n.language)?.text) || t("hub.store.closed", { defaultValue: "Closed" })}</Text>
              </View>
            </View>
          </>
        ) : null}
      </View>
      {/* Logo: round, white ring, overlapping the cover. */}
      <View style={styles.logoWrap}>
        {vendor.photo_url ? (
          <Image source={{ uri: vendor.photo_url }} style={styles.logo} contentFit="cover" />
        ) : (
          <Text style={styles.logoInitial}>{(vendor.name.trim().charAt(0) || "?").toUpperCase()}</Text>
        )}
      </View>
      <View style={styles.caption}>
        <View style={styles.nameRow}>
          <Highlighted style={styles.name} numberOfLines={1} ellipsizeMode="tail" text={vendor.name} />
          {vendor.is_verified ? <VerifiedBadge size={14} label={vendor.verification_tier === 2 ? undefined : verifiedLabel} tier={vendor.verification_tier} /> : null}
        </View>
        {/* What they sell, in the store's own words, so the card answers "is this for me" before the tap. */}
        <Text style={styles.bio} numberOfLines={2}>
          {bio || " "}
        </Text>
        <View style={styles.meta}>
          {rated ? (
            <View style={styles.ratingRow}>
              <RatingStars value={avg} size={12} />
              <Text style={styles.rating}>{`${avg.toFixed(1)} (${count})`}</Text>
            </View>
          ) : null}
          {fulfil ? (
            <Text style={styles.rating} numberOfLines={1}>
              {fulfil}
            </Text>
          ) : null}
        </View>
        {showLocation && loc ? (
          <View style={styles.locRow}>
            <MapPin size={12} color={colors.muted} strokeWidth={2} />
            <Text style={styles.loc} numberOfLines={1} ellipsizeMode="tail">
              {loc}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  dCard: { borderRadius: radius.card, backgroundColor: colors.surface, overflow: "hidden", ...shadow({ opacity: 0.08, radius: 10, offsetY: 3, elevation: 2 }) },
  dMedia: { width: "100%", overflow: "visible", aspectRatio: 4 / 3, backgroundColor: colors.fill },
  dLogo: { position: "absolute", left: 12, bottom: -22, width: 44, height: 44, borderRadius: 14, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.paper, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  dBody: { paddingHorizontal: 12, paddingTop: 28, paddingBottom: 12, gap: 2 },
  dName: { flexShrink: 1, fontSize: typeSize.body, lineHeight: 20, fontWeight: "600", color: colors.text },
  etaChip: { position: "absolute", left: 8, bottom: 8, borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: 8, paddingVertical: 3 },
  closedShade: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.scrim, opacity: 0.35 },
  closedChipWrap: { position: "absolute", right: 8, bottom: 8 },
  closedChip: { borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 3 },
  closedText: { fontSize: typeSize.caption, fontWeight: "700", color: colors.text },
  stripHit: { width: 220 },
  stripSkeleton: { height: 210, borderRadius: radius.card, backgroundColor: colors.paper },
  railHit: { width: 176 },
  gridHit: { width: "48.5%", marginBottom: 12 },
  gridSkeleton: { aspectRatio: 0.85, borderRadius: radius.card, backgroundColor: colors.paper },
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
    paddingBottom: 12,
  },
  cardRail: { width: 220 },
  cardGrid: { width: "100%" },
  cover: { width: "100%" },
  coverRail: { height: 96 },
  coverGrid: { height: 84 },
  logoWrap: {
    marginTop: -24,
    marginLeft: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: { width: "100%", height: "100%" },
  logoInitial: { fontSize: typeSize.headline, fontWeight: "700", color: colors.primaryText },
  caption: { paddingHorizontal: 12, paddingTop: 6, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4, minWidth: 0 },
  name: { flexShrink: 1, minWidth: 0, fontSize: typeSize.label, fontWeight: "700", color: colors.text },
  bio: { fontSize: typeSize.meta, lineHeight: 17, minHeight: 34, color: colors.muted },
  meta: { gap: 2 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  rating: { fontSize: typeSize.caption, lineHeight: 16, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] },
  locRow: { marginTop: 2, flexDirection: "row", alignItems: "center", gap: 4, minWidth: 0 },
  loc: { flexShrink: 1, minWidth: 0, fontSize: typeSize.caption, lineHeight: 16, color: colors.muted },
})
