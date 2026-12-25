import { Highlighted } from "@/components/highlight"
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native"
import { Image } from "expo-image"
import { useRouter } from "expo-router"
import { VerifiedBadge } from "@/components/verified-badge"
import { useTranslation } from "react-i18next"
import { formatCardPrice } from "@/lib/money"
import { FavouriteHeart } from "@/components/favourite-heart"
import { Avatar, monogramColors } from "@/components/avatar"
import { Icon } from "@/components/ui/icon"
import { Button } from "@/components/ui/button"
import { PressableScale } from "@/components/ui/pressable-scale"
import { mainCategory, serviceMainCategory } from "@/lib/expert-category"
import type { ExpertCatalogService, ExpertProfile, ExpertService } from "@/lib/types"
import { seedExpertCatalogService } from "@/lib/use-expert-catalog-services"
import { useGridCellWidth } from "@/components/catalog-grid"
import { catalogCardWidth, useCatalogGridColumns } from "@/lib/responsive-layout"
import { RatingStars } from "@/components/rating-stars"
import { colors, radius, shadow, type as typeSize } from "@/lib/theme"

export function expertProfilePath(p: { id: string; slug?: string | null }): string {
  return `/experts/${encodeURIComponent(p.slug || p.id)}`
}

export function expertBookPath(serviceId: string): string {
  return `/experts/book/${encodeURIComponent(serviceId)}`
}

export function expertServicePath(serviceId: string): string {
  return `/experts/s/${encodeURIComponent(serviceId)}`
}

/** Ask for a price: a support request already titled with the service and the expert. */
export function expertQuoteRoute(service: ExpertCatalogService, quoteWord: string) {
  return { pathname: "/support/new", params: { topic: "booking", subject: `${quoteWord}: ${service.title} · ${service.expert.display_name}`.slice(0, 120) } }
}

export function expertServiceToCatalog(s: ExpertService, expert: ExpertProfile): ExpertCatalogService {
  return {
    id: s.id,
    title: s.title,
    short_description: s.short_description,
    image_url: s.image_url,
    fulfillment_type: s.fulfillment_type,
    pricing_type: s.pricing_type,
    hourly_rate: s.hourly_rate,
    hourly_currency: s.hourly_currency,
    fixed_amount: s.fixed_amount,
    fixed_currency: s.fixed_currency,
    package_label: s.package_label,
    default_duration_minutes: s.default_duration_minutes,
    expert: {
      id: expert.id,
      slug: expert.slug,
      display_name: expert.display_name,
      image_url: expert.image_url,
      category: expert.category,
      main_category: expert.main_category,
      is_verified: expert.is_verified,
    },
  }
}

/**
 * Featured expert: photo (or a soft monogram), name, what they do, and rating plus starting price, so the card
 * answers "who is this and can they help me" before the tap.
 */
export function ExpertFeaturedChip({ expert, grid }: { expert: ExpertProfile; grid?: boolean }) {
  const router = useRouter()
  const { t } = useTranslation("app")
  const tone = monogramColors(expert.display_name)
  const what = (expert.headline || expert.category || "").trim()
  const rated = Number(expert.rating_count) > 0 && Number(expert.rating_avg) > 0
  const cell = useGridCellWidth()
  const fp = expert.from_price
  const price =
    fp && "quote" in fp
      ? t("experts.directory.customQuote", { defaultValue: "Custom quote" })
      : fp
        ? t(fp.per === "hour" ? "experts.directory.fromPerHour" : "experts.directory.from", { price: formatCardPrice(fp.amount, fp.currency), defaultValue: fp.per === "hour" ? "From {{price}}/hr" : "From {{price}}" })
        : null
  return (
    <View style={grid ? [styles.featGrid, cell ? { width: cell } : null] : styles.featHit}>
      <PressableScale
        prefetch={expertProfilePath(expert)}
        onPress={() => router.push(expertProfilePath(expert) as never)}
        scaleTo={0.97}
        accessibilityRole="button"
        accessibilityLabel={[expert.display_name, what, price].filter(Boolean).join(". ")}
        style={styles.featCard}
      >
        <View style={[styles.featPhoto, { backgroundColor: expert.image_url ? colors.fill : tone.bg }]}>
          {expert.image_url ? (
            <Image source={{ uri: expert.image_url }} style={styles.photoImg} contentFit="cover" transition={150} />
          ) : (
            <Text style={[styles.featInitials, { color: tone.fg }]}>{initialsOf(expert.display_name)}</Text>
          )}
        </View>
        <View style={styles.featBody}>
          <View style={styles.dirNameRow}>
            <Text style={styles.featName}>
              {expert.display_name}
            </Text>
            {expert.is_verified ? <VerifiedBadge size={13} kind="expert" tier={expert.verification_tier} /> : null}
          </View>
          <Text style={styles.featWhat}>
            {what || " "}
          </Text>
          <View style={styles.ratingRow}>
            {rated ? <RatingStars value={Number(expert.rating_avg)} size={12} /> : null}
            <Text style={styles.featMeta}>
              {price || (rated ? Number(expert.rating_avg).toFixed(1) : " ")}
            </Text>
          </View>
        </View>
      </PressableScale>
      <FavouriteHeart type="expert" id={expert.id} />
    </View>
  )
}

function initialsOf(name: string): string {
  const parts = name.replace(/^(dr|mr|mrs|ms)\.?\s+/i, "").trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  return ((parts[0]![0] || "") + (parts.length > 1 ? parts[parts.length - 1]![0] : "")).toUpperCase()
}

export function ExpertFeaturedSkeleton() {
  return <View style={[styles.featHit, styles.featSkeleton]} />
}

export function ExpertDirectoryCard({ expert, onBeforeNavigate }: { expert: ExpertProfile; onBeforeNavigate?: () => void }) {
  const router = useRouter()
  const { t, i18n } = useTranslation("app")
  const directoryColumns = useCatalogGridColumns()
  const cell = useGridCellWidth()
  const fp = expert.from_price
  const priceLine =
    fp && "quote" in fp
      ? t("experts.directory.customQuote", { defaultValue: "Custom quote" })
      : fp
        ? t(fp.per === "hour" ? "experts.directory.fromPerHour" : "experts.directory.from", { price: formatCardPrice(fp.amount, fp.currency), defaultValue: fp.per === "hour" ? "From {{price}}/hr" : "From {{price}}" })
        : expert.pricing_hint || null
  const nextLine = expert.next_available_at
    ? t("experts.directory.nextAvailable", { when: new Date(expert.next_available_at).toLocaleString(i18n.language, { weekday: "short", hour: "numeric", minute: "2-digit" }), defaultValue: "Next: {{when}}" })
    : null
  return (
    <View style={[styles.gridHit, { width: cell ?? catalogCardWidth(directoryColumns) }]}>
    <PressableScale
      prefetch={expertProfilePath(expert)}
      onPress={() => { onBeforeNavigate?.(); router.push(expertProfilePath(expert) as never) }}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={expert.display_name}
    >
      <View style={styles.stripCard}>
        <View style={styles.stripPhoto}>
          {expert.image_url ? (
            <Image source={{ uri: expert.image_url }} style={styles.photoImg} contentFit="cover" />
          ) : (
            <View style={[styles.photoFallback, { backgroundColor: monogramColors(expert.display_name).bg }]}>
              <Text style={[styles.initialLg, { color: monogramColors(expert.display_name).fg }]}>{initialsOf(expert.display_name)}</Text>
            </View>
          )}
        </View>
        <View style={styles.dirCaption}>
          <View style={styles.dirNameRow}>
            <Highlighted style={styles.dirName} text={expert.display_name} />
            {expert.is_verified ? <VerifiedBadge size={13} kind="expert" tier={expert.verification_tier} /> : null}
          </View>
          <View style={styles.ratingRow}>
            {Number(expert.rating_count) > 0 && Number(expert.rating_avg) > 0 ? (
              <>
                <RatingStars value={Number(expert.rating_avg)} size={12} />
                <Text style={styles.rating}>{`${Number(expert.rating_avg).toFixed(1)} (${expert.rating_count})`}</Text>
              </>
            ) : (
              <Text style={styles.rating}> </Text>
            )}
          </View>
          {/* Both lines are always drawn so every expert card has the same height. */}
          <Text style={styles.hint}>
            {priceLine || " "}
          </Text>
          <Text style={styles.hint}>
            {nextLine || " "}
          </Text>
        </View>
      </View>
    </PressableScale>
    <FavouriteHeart type="expert" id={expert.id} />
    </View>
  )
}

/** The service's own photo, or its need's glyph, large and soft in the corner. Fills its frame. */
function ServicePicture({ service, size }: { service: ExpertCatalogService; size: number }) {
  const cat = mainCategory(serviceMainCategory(service))
  const photo = service.image_url?.trim()
  if (photo) return <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} cachePolicy="memory-disk" />
  return (
    <View style={styles.svcGlyph} pointerEvents="none">
      <Icon name={cat.icon} size={size} color={cat.fg} strokeWidth={1.5} />
    </View>
  )
}

/** The service's picture as a small square, beside its name. */
export function ServiceThumb({ service, size }: { service: ExpertCatalogService; size: number }) {
  const cat = mainCategory(serviceMainCategory(service))
  const photo = service.image_url?.trim()
  return (
    <View style={{ width: size, height: size, borderRadius: 14, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: cat.bg }}>
      {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} cachePolicy="memory-disk" /> : <Icon name={cat.icon} size={size / 2} color={cat.fg} strokeWidth={1.7} />}
    </View>
  )
}

/** The same picture as the service's card, across the top of the open service, where a product shows its photo. */
export function ServiceHero({ service }: { service: ExpertCatalogService }) {
  const cat = mainCategory(serviceMainCategory(service))
  return (
    <View style={[styles.svcHero, service.image_url ? styles.svcHeroPhoto : null, { backgroundColor: cat.bg }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ServicePicture service={service} size={150} />
    </View>
  )
}

/**
 * A bookable service, laid out like a Mart product card: a picture block (the need's colour and glyph, with duration
 * and online or in person on it), then the price, the title and who gives it. The card opens the service. The button at
 * its foot goes straight to picking a time, or to asking for a price when the expert agrees one with you.
 */
export function ExpertServiceCard({
  service,
  showExpert = true,
  style,
}: {
  service: ExpertCatalogService
  showExpert?: boolean
  /** Overrides the grid width, e.g. a fixed width in the "More from" row. */
  style?: StyleProp<ViewStyle>
  /** @deprecated Duration now always shows on the picture. */
  showTypicalSession?: boolean
}) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const columns = useCatalogGridColumns()
  const cell = useGridCellWidth()
  const expert = service.expert
  const cat = mainCategory(serviceMainCategory(service))
  const minutes = Number(service.default_duration_minutes) || 0
  const where =
    service.fulfillment_type === "in_person"
      ? t("experts.profile.fulfillmentInPerson", { defaultValue: "In person" })
      : service.fulfillment_type === "both"
        ? t("experts.profile.fulfillmentBoth", { defaultValue: "Online or in person" })
        : t("experts.profile.fulfillmentOnline", { defaultValue: "Online" })
  const quote = service.pricing_type === "quote"

  const openDetail = () => {
    seedExpertCatalogService(service)
    router.push(expertServicePath(service.id) as never)
  }

  const act = () => {
    seedExpertCatalogService(service)
    if (quote) router.push(expertQuoteRoute(service, t("experts.service.quoteSubject", { defaultValue: "Quote" })) as never)
    else router.push(expertBookPath(service.id) as never)
  }

  return (
    <View style={[styles.svcHit, styles.svcCard, { width: cell ?? catalogCardWidth(columns) }, style]}>
      <PressableScale prefetch={expertServicePath(service.id)} onPress={openDetail} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${service.title}. ${expert.display_name}`} style={styles.svcOpen}>
        <View style={[styles.svcMedia, { backgroundColor: cat.bg }]}>
          <ServicePicture service={service} size={64} />
          <View style={styles.svcTags}>
            {minutes > 0 ? (
              <View style={styles.svcTag}>
                <Icon name="clock" size={11} color={colors.text} />
                <Text style={styles.svcTagText}>{t("experts.card.minutes", { count: minutes, defaultValue: "{{count}} min" })}</Text>
              </View>
            ) : null}
            <View style={styles.svcTag}>
              <Text style={styles.svcTagText}>
                {where}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.svcBody}>
          <ServicePriceRow service={service} />
          <Text style={styles.svcTitle}>
            {service.title}
          </Text>
          {showExpert ? (
            <View style={styles.expertRow}>
              <Avatar name={expert.display_name} uri={expert.image_url} size={20} />
              <Text style={styles.expertName}>
                {expert.display_name}
              </Text>
              {expert.is_verified ? <VerifiedBadge size={13} kind="expert" /> : null}
            </View>
          ) : null}
        </View>
      </PressableScale>
      <View style={styles.svcAction}>
        <Button
          size="sm"
          variant="tinted"
          label={quote ? t("experts.card.askPrice", { defaultValue: "Ask price" }) : t("experts.card.book", { defaultValue: "Book" })}
          accessibilityHint={service.title}
          onPress={act}
        />
      </View>
    </View>
  )
}

export function ExpertServiceSkeleton() {
  const columns = useCatalogGridColumns()
  const cell = useGridCellWidth()
  return <View style={[styles.svcHit, { width: cell ?? catalogCardWidth(columns) }, styles.svcSkeleton]} />
}

export function ServicePriceRow({ service: s }: { service: ExpertCatalogService }) {
  const { t } = useTranslation("app")
  if (s.pricing_type === "quote") {
    return (
      <View style={styles.priceRow}>
        <Text style={styles.pricePrefix}>
          {t("experts.bookingWizard.priceQuote", { defaultValue: "We’ll agree price later" })}
        </Text>
      </View>
    )
  }
  if (s.pricing_type === "hourly" && s.hourly_rate != null) {
    return (
      <View style={styles.priceRow}>
        <Text style={styles.price}>{formatCardPrice(s.hourly_rate, s.hourly_currency)}</Text>
        <Text style={styles.priceSuffix}>{t("experts.card.perHour", { defaultValue: "/hr" })}</Text>
      </View>
    )
  }
  if (s.pricing_type === "fixed" && s.fixed_amount != null) {
    return (
      <View style={styles.priceRow}>
        <Text style={styles.price}>{formatCardPrice(s.fixed_amount, s.fixed_currency)}</Text>
        {s.package_label ? <Text style={styles.priceSuffix}>— {s.package_label}</Text> : null}
      </View>
    )
  }
  return (
    <View style={styles.priceRow}>
      <Text style={styles.pricePrefix}>{t("experts.bookingWizard.priceDash", { defaultValue: "-" })}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  featHit: { width: 176 },
  featGrid: { width: "48.5%" },
  featSkeleton: { height: 236, borderRadius: radius.card, backgroundColor: colors.fill },
  featCard: { flexGrow: 1, borderRadius: radius.card, backgroundColor: colors.surface, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  featPhoto: { width: "100%", aspectRatio: 1.15, alignItems: "center", justifyContent: "center" },
  featInitials: { fontSize: typeSize.largeTitle, fontWeight: "700", letterSpacing: -0.5 },
  featBody: { padding: 10, gap: 3 },
  featName: { flexShrink: 1, fontSize: typeSize.label, fontWeight: "700", color: colors.text },
  featWhat: { fontSize: typeSize.meta, lineHeight: 17, minHeight: 34, color: colors.muted },
  featMeta: { fontSize: typeSize.caption, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] },
  stripHit: { width: 120 },
  stripSkeleton: { aspectRatio: 0.82, borderRadius: radius.card, backgroundColor: colors.neutralSurface },
  stripCard: {
    overflow: "hidden",
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  stripPhoto: { width: "100%", aspectRatio: 1, backgroundColor: colors.paper },
  photoImg: { width: "100%", height: "100%" },
  photoFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  initial: { fontSize: typeSize.title, fontWeight: "700", color: colors.onPrimary },
  initialLg: { fontSize: typeSize.largeTitle, fontWeight: "700", color: colors.onPrimary },
  stripCaption: { paddingHorizontal: 8, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  stripName: { fontSize: typeSize.caption, fontWeight: "600", color: colors.text },
  gridHit: { width: "48.5%", marginBottom: 12 },
  dirCaption: { paddingHorizontal: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  avatarTick: { position: "absolute", right: -4, bottom: -2, borderRadius: 10, backgroundColor: colors.surface },
  personHit: { width: "100%" },
  person: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  personBody: { flex: 1, gap: 2 },
  nextPill: { borderRadius: radius.pill, backgroundColor: colors.successSurface, paddingHorizontal: 10, paddingVertical: 4 },
  nextText: { fontSize: typeSize.caption, fontWeight: "600", color: colors.successText },
  svcRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 64 },
  svcRowRule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  dirNameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  dirName: { flexShrink: 1, fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
  ratingRow: { marginTop: 2, flexDirection: "row", flexWrap: "wrap", alignItems: "center", alignContent: "center", gap: 4, minHeight: 16 },
  rating: { fontSize: typeSize.caption, fontWeight: "600", color: colors.muted },
  hint: { marginTop: 4, fontSize: typeSize.caption, fontWeight: "500", color: colors.muted },
  svcHit: { width: "48.5%" },
  svcSkeleton: { height: 236, borderRadius: radius.card, backgroundColor: colors.fill },
  svcOpen: { flexGrow: 1 },
  // One line at the foot of every card, so buttons in a row sit level.
  svcAction: { paddingHorizontal: 12, paddingBottom: 12 },
  svcCard: { borderRadius: radius.card, overflow: "hidden", backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  svcMedia: { width: "100%", aspectRatio: 4 / 3, justifyContent: "space-between", overflow: "hidden" },
  // Wider than a product photo: a drawn picture needs less height, and the times stay close to the top.
  svcHero: { width: "100%", aspectRatio: 16 / 9, borderRadius: radius.card, overflow: "hidden", marginBottom: 16 },
  // A real photo gets the product photo's 4:3; the drawn picture stays shallower.
  svcHeroPhoto: { aspectRatio: 4 / 3 },
  svcGlyph: { position: "absolute", right: -6, bottom: -8, opacity: 0.35 },
  svcTags: { flexDirection: "row", flexWrap: "wrap", gap: 4, padding: 8 },
  svcTag: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "rgba(255,255,255,0.94)", borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 },
  svcTagText: { fontSize: typeSize.caption, fontWeight: "700", color: colors.text },
  svcBody: { flex: 1, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 3 },
  svcTitle: { fontSize: typeSize.body, fontWeight: "500", lineHeight: 20, color: colors.text },
  svcFoot: { marginTop: "auto", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  svcPrice: { flexShrink: 1, minWidth: 0 },
  book: { minHeight: 44, paddingHorizontal: 14, justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.selected },
  bookText: { fontSize: typeSize.meta, fontWeight: "700", color: colors.onSelected },
  request: { minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  requestText: { fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  expertRow: { marginTop: "auto", paddingTop: 6, flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0 },
  expertName: { flexShrink: 1, minWidth: 0, fontSize: typeSize.caption, fontWeight: "500", color: colors.text },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 4 },
  pricePrefix: { fontSize: typeSize.caption, fontWeight: "500", color: colors.muted },
  price: { fontSize: typeSize.body, lineHeight: 22, fontWeight: "700", color: colors.text },
  priceSuffix: { fontSize: typeSize.caption, fontWeight: "500", color: colors.muted },
})
