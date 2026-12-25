import { Avatar } from "@/components/avatar"
import { Media } from "@/components/ui/media"
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native"
import { Icon } from "@/components/ui/icon"
import { useTranslation } from "react-i18next"
import { VerifiedBadge } from "@/components/verified-badge"
import { storeOpenLine } from "@/lib/store-hours"
import { deliveryLine } from "@/lib/delivery-line"
import type { ReviewSummary } from "@/lib/use-reviews"
import type { HubVendor } from "@/lib/types"
import { colors, radius, type as typeSize } from "@/lib/theme"

const LOGO = 76
const OVERLAP = 40

/** Cover height follows the screen width (about a 3:1 banner), within limits, so every store's header matches on a given device. */
export function coverHeight(windowWidth: number): number {
  return Math.round(Math.min(160, Math.max(112, windowWidth * 0.34)))
}

/**
 * Store header with one slot per fact, so two stores normally have the same header height (a long name takes more lines
 * and pushes the rest down): cover, logo
 * overlapping it, then one line each for the name, the location and a status line that
 * holds the open state, rating and product count. A slot with nothing to show stays empty.
 */
export function StoreHeader({
  vendor,
  line,
  summary,
  productCount,
  skeleton,
  bleed,
}: {
  vendor: HubVendor | null
  line: string
  summary: ReviewSummary | null
  productCount: number
  /** Same dimensions as the loaded header, with grey blocks instead of content. */
  skeleton?: boolean
  /** Phones: the cover runs edge to edge under the floating bar; this is the status bar height to add to it. */
  bleed?: number
}) {
  const { t, i18n } = useTranslation("app")
  const { width } = useWindowDimensions()
  const open = vendor ? storeOpenLine(vendor, t, i18n.language) : null
  const location = (vendor?.location || "").trim()
  const delivery = vendor ? deliveryLine(vendor, t) : null
  const rated = Boolean(summary && summary.count && summary.avg != null)

  if (skeleton) {
    return (
      <View>
        <View style={[styles.cover, { height: coverHeight(width) }]} />
        <View style={styles.row}>
          <View style={[styles.logoWrap, styles.skelFill]} />
          <View style={styles.body}>
            <View style={styles.nameSlot}>
              <View style={[styles.skelBar, { width: "60%", height: 20 }]} />
            </View>
            <View style={styles.locSlot}>
              <View style={[styles.skelBar, { width: "40%" }]} />
            </View>
            <View style={styles.statusSlot}>
              <View style={[styles.skelBar, { width: "50%" }]} />
            </View>
            <View style={styles.statusSlot}>
              <View style={[styles.skelBar, { width: "35%" }]} />
            </View>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View>
      <View style={[styles.cover, { height: coverHeight(width) + (bleed ?? 0) }, bleed != null && styles.coverBleed]}>
        <Media uri={vendor?.cover_url} fallback={line === "mart" ? "mart" : "food"} style={StyleSheet.absoluteFill} />
        {open ? (
          <View style={styles.coverChip}>
            <Text style={[styles.chipText, open.open ? styles.chipTextOn : styles.chipTextOff]}>
              {open.text}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.row}>
        <View style={styles.logoWrap}>
          <Avatar name={vendor?.name || "?"} uri={vendor?.photo_url} size={LOGO} square />
        </View>
        <View style={styles.body}>
          <View style={styles.nameSlot}>
            <Text style={styles.name}>
              {vendor?.name}
            </Text>
            {vendor?.is_verified ? <VerifiedBadge size={18} tier={vendor.verification_tier} explain /> : null}
          </View>
          <View style={styles.locSlot}>
            {location ? (
              <>
                <Icon name="pin" size={14} color={colors.muted} strokeWidth={2} />
                <Text style={styles.loc}>
                  {location}
                </Text>
              </>
            ) : null}
          </View>
          {vendor?.cuisine ? (
            <View style={styles.statusSlot}>
              <Text style={styles.meta}>{vendor.cuisine}</Text>
            </View>
          ) : null}
          <View style={styles.statusSlot}>
            <Text style={styles.meta}>
              {[
                rated ? `★ ${(summary!.avg as number).toFixed(1)} (${summary!.count})` : null,
                t("hub.vendorProductCount", { defaultValue: "{{count}} products", count: productCount }),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </View>
          <View style={styles.statusSlot}>
            <Text style={styles.meta}>{delivery || " "}</Text>
          </View>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  skelFill: { backgroundColor: colors.paper, borderColor: colors.paper },
  skelBar: { height: 14, borderRadius: 7, backgroundColor: colors.paper },
  cover: { borderRadius: 20, overflow: "hidden", backgroundColor: colors.paper },
  coverBleed: { borderRadius: 0, marginHorizontal: -24 },
  row: { flexDirection: "row", gap: 14, marginTop: -OVERLAP, paddingHorizontal: 4, marginBottom: 16 },
  logoWrap: {
    width: LOGO,
    height: LOGO,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  // Starts below the cover edge: only the logo overlaps the cover.
  body: { flex: 1, minWidth: 0, marginTop: OVERLAP + 4 },
  nameSlot: { minHeight: 28, flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontSize: typeSize.headline, fontWeight: "700", letterSpacing: -0.3, color: colors.text },
  locSlot: { minHeight: 20, flexDirection: "row", alignItems: "center", gap: 5 },
  loc: { flexShrink: 1, fontSize: typeSize.meta, color: colors.muted },
  statusSlot: { minHeight: 22, flexDirection: "row", alignItems: "center" },
  coverChip: { position: "absolute", right: 10, bottom: 10, maxWidth: "70%", borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: typeSize.caption, fontWeight: "600" },
  chipTextOn: { color: colors.successText },
  chipTextOff: { color: colors.neutralText },
  meta: { flexShrink: 1, fontSize: typeSize.meta, color: colors.muted },
})
