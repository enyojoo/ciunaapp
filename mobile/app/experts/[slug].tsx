import { SectionHeader } from "@/components/ui/section-header"
import { CatalogGrid } from "@/components/catalog-grid"
import { useRef, useState } from "react"
import { ScrollView, Linking, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native"
import { StatusBar } from "expo-status-bar"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { FavouriteHeart } from "@/components/favourite-heart"
import { RatingLine, ReviewsSection } from "@/components/reviews-section"
import { useReviews } from "@/lib/use-reviews"
import { goBack } from "@/components/hub-line-page-shell"
import { coverHeight } from "@/components/store-header"
import { NAV_BAR_HEIGHT, NavBar } from "@/components/ui/nav-bar"
import { mainCategory, expertMainCategory } from "@/lib/expert-category"
import { useOptionalResponsiveLayout } from "@/lib/responsive-layout"
import { HubTopBar } from "@/components/hub-top-bar"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import {
  ExpertServiceCard,
  ExpertServiceSkeleton,
  expertServiceToCatalog,
} from "@/components/expert-catalog"
import { ScreenScroll } from "@/components/screen"
import { EXPERT_NOT_FOUND, useExpertProfile } from "@/lib/use-expert-profile"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { VerifiedBadge } from "@/components/verified-badge"
import { ShareButton } from "@/components/share-button"
import { ExpertAvailabilityCard } from "@/components/expert-availability-card"
import { expertLink } from "@/lib/share-link"
import { AboutCard, type AboutFact } from "@/components/about-card"
import { languageName } from "@/lib/language-name"
import { Avatar } from "@/components/avatar"
import { Button } from "@/components/ui/button"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { Icon, type IconName } from "@/components/ui/icon"
import { formatCardPrice } from "@/lib/money"
import { expertBookPath } from "@/components/expert-catalog"
import { colors, radius, type as typeSize } from "@/lib/theme"

/**
 * Expert profile, built like a storefront: on phones a band in the colour of what they do runs under a clear bar (Back,
 * Share, favourite), the photo overlaps it, and once the name has scrolled away the bar turns solid and shows it.
 */
export default function ExpertProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const router = useRouter()
  const { t, i18n } = useTranslation("app")
  const { data, loading, error, revalidate } = useExpertProfile(slug)
  const profile = data?.profile ?? null
  const services = data?.services ?? []
  const notFound = !loading && (Boolean(error) || !profile)

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)

  const reviews = useReviews(profile ? { kind: "expert", slug: String(slug) } : null)
  const profileId = profile?.id ?? null

  const layout = useOptionalResponsiveLayout()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const overCover = !layout?.showSidebarShell && (layout?.mode ?? "mobile") === "mobile"
  const [solid, setSolid] = useState(false)
  // The band is shorter than a store's cover: it is only colour, and the name comes sooner.
  const band = Math.round(coverHeight(width) * 0.75)

  const actions = (
    <>
      {profile?.slug ? <ShareButton url={expertLink(profile.slug)} title={profile.display_name} placement="bar" /> : null}
      {profileId ? <FavouriteHeart type="expert" id={profileId} placement="bar" /> : null}
    </>
  )
  const cat = mainCategory(profile ? expertMainCategory(profile) : "errands")
  const topBar = <HubTopBar backHref="/experts" trailing={profileId ? actions : null} />

  const bio = (profile?.bio || "").trim()
  const meeting = (profile?.meeting_hint || "").trim()
  const category = (profile?.category || "").trim()
  const location = (profile?.service_area || "").trim()
  const languages = profile?.languages ?? []
  const credentials = profile?.credentials ?? []
  /** Each fact says what it is: a bare "English, Russian" could mean anything. Years are in the stat strip already. */
  const facts: AboutFact[] = [
    { icon: "translate" as const, label: t("experts.profile.speaks", { defaultValue: "Speaks" }), lines: languages.length ? [languages.map((l) => languageName(l, i18n.language)).join(", ")] : [] },
    { icon: "pin" as const, label: t("experts.filters.how", { defaultValue: "How you meet" }), lines: meeting ? [meeting] : [] },
    { icon: "document" as const, label: t("experts.profile.credentials", { defaultValue: "Credentials" }), lines: credentials.map((c) => [c.title, c.issuer, c.year].filter(Boolean).join(" · ")).filter(Boolean) },
  ].filter((f) => f.lines.length > 0)

  const scrollRef = useRef<ScrollView>(null)
  const servicesY = useRef(0)
  const stats: { label: string; value: string }[] = []
  if (reviews.summary?.avg != null && reviews.summary.count > 0) {
    stats.push({ label: t("experts.profile.statRating", { defaultValue: "Rating" }), value: reviews.summary.avg.toFixed(1) })
    stats.push({ label: t("experts.profile.statReviews", { defaultValue: "Reviews" }), value: String(reviews.summary.count) })
  }
  if (profile?.years_experience) stats.push({ label: t("experts.profile.statYears", { defaultValue: "Years" }), value: String(profile.years_experience) })
  const bookable = services.filter((sv) => sv.pricing_type !== "quote")
  const from = profile?.from_price
  const bookLabel =
    from && "amount" in from
      ? t("experts.profile.bookFrom", { price: formatCardPrice(from.amount, from.currency), defaultValue: "Book · from {{price}}" })
      : t("experts.profile.bookSession", { defaultValue: "Book a session" })
  const onBook = () => {
    if (services.length === 1 && bookable.length === 1) router.push(expertBookPath(bookable[0]!.id) as never)
    else scrollRef.current?.scrollTo({ y: Math.max(servicesY.current - 12 - (overCover ? insets.top + NAV_BAR_HEIGHT + 6 : 0), 0), animated: true })
  }

  if (loading && !profile) {
    return (
      <View style={{ flex: 1 }}>
      {topBar}
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <StatusBar style="dark" />
        <View style={styles.identityRow} accessibilityLabel={t("common.loading", { defaultValue: "Loading" })}>
          <View style={[styles.avatarWrap, styles.skel]} />
          <View style={[styles.identityBody, { marginTop: 8 }]}>
            <View style={[styles.skelBar, { width: "60%", height: 22 }]} />
            <View style={[styles.skelBar, { width: "80%", marginTop: 10 }]} />
            <View style={[styles.skelBar, { width: "40%", marginTop: 10 }]} />
          </View>
        </View>
        <View style={[styles.skelBar, { height: 96, marginTop: 20, borderRadius: 16 }]} />
        <View style={[styles.skelBar, { height: 96, marginTop: 12, borderRadius: 16 }]} />
      </ScreenScroll>
      </View>
    )
  }

  if (error && !profile && !(error instanceof Error && error.message === EXPERT_NOT_FOUND)) {
    return (
      <View style={{ flex: 1 }}>
      {topBar}
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <StatusBar style="dark" />
        <LoadError onRetry={() => void revalidate()} />
      </ScreenScroll>
      </View>
    )
  }

  if (notFound || !profile) {
    return (
      <View style={{ flex: 1 }}>
      {topBar}
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <StatusBar style="dark" />
        <EmptyState glyph="expert"
          title={t("hub.expertNotFound", { defaultValue: "Expert not found" })}
          actionLabel={t("hub.expertsAll", { defaultValue: "All experts" })}
          onAction={() => router.replace("/experts" as never)}
        />
      </ScreenScroll>
      </View>
    )
  }

  return (
    <View style={{ flex: 1 }}>
    <StatusBar style="dark" />
    {overCover ? null : topBar}
    <ScreenScroll
      scrollRef={scrollRef}
      edges={["left", "right"]}
      onScrollY={(y) => { if (overCover) setSolid(y > band - NAV_BAR_HEIGHT + 24) }}
      contentStyle={{ ...NARROW_COLUMN, paddingBottom: 112, ...(overCover ? { paddingTop: 0 } : null) }}
    >
      <View style={[styles.band, { height: band + (overCover ? insets.top : 0), backgroundColor: cat.bg }, overCover && styles.bandBleed]}>
        <View style={styles.bandGlyph} pointerEvents="none">
          <Icon name={cat.icon} size={110} color={cat.fg} strokeWidth={1.5} />
        </View>
      </View>
      <View style={styles.identity}>
        <View style={styles.photo}>
          <Avatar name={profile.display_name} uri={profile.image_url} size={PHOTO} />
        </View>
        <View style={styles.identityBody}>
          <View style={styles.nameRow}>
            <Text style={styles.name} accessibilityRole="header">{profile.display_name}</Text>
            {profile.is_verified ? <VerifiedBadge size={18} kind="expert" tier={profile.verification_tier} explain /> : null}
          </View>
          {profile.headline || category ? <Text style={styles.headline}>{profile.headline || category}</Text> : null}
          {location ? (
            <View style={styles.locRow}>
              <Icon name="pin" size={14} color={colors.muted} strokeWidth={2} />
              <Text style={styles.loc}>{location}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {stats.length > 0 ? (
        <View style={styles.stats}>
          {stats.map((st) => (
            <View key={st.label} style={styles.stat}>
              <Text style={styles.statValue}>{st.value}</Text>
              <Text style={styles.statLabel}>{st.label}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {profile.intro_video_url ? (
        <Button variant="secondary" label={t("experts.profile.introVideo", { defaultValue: "Watch intro video" })} onPress={() => void Linking.openURL(profile.intro_video_url as string)} />
      ) : null}

      {profile.slug ? <ExpertAvailabilityCard slug={profile.slug} /> : null}

      {bio || facts.length > 0 ? (
        <View>
          <SectionHeader title={t("experts.profile.about", { defaultValue: "About" })} />
          <AboutCard bio={bio} facts={facts} />
        </View>
      ) : null}

      <View onLayout={(e) => { servicesY.current = e.nativeEvent.layout.y }}><SectionHeader title={t("experts.profile.servicesHeading", { defaultValue: "Services" })} /></View>
      {loading && services.length === 0 ? (
        <CatalogGrid style={styles.grid}>
          <ExpertServiceSkeleton />
          <ExpertServiceSkeleton />
          <ExpertServiceSkeleton />
          <ExpertServiceSkeleton />
        </CatalogGrid>
      ) : services.length === 0 ? (
        <EmptyState glyph="expert" title={t("experts.profile.noServices", { defaultValue: "No bookable services yet." })} />
      ) : (
        <CatalogGrid style={styles.grid}>
          {services.map((s) => (
            <ExpertServiceCard
              key={s.id}
              service={expertServiceToCatalog(s, profile)}
              showExpert={false}
              showTypicalSession
            />
          ))}
        </CatalogGrid>
      )}
      <ReviewsSection state={reviews} />
    </ScreenScroll>
    {services.length > 0 ? (
      <StickyActionBar>
        <Button size="lg" label={bookLabel} onPress={onBook} />
      </StickyActionBar>
    ) : null}
    {overCover ? (
      <View style={styles.floating} pointerEvents="box-none">
        <NavBar
          title={solid ? profile.display_name : undefined}
          variant={solid ? "default" : "overlay"}
          hairline={solid}
          onBack={() => goBack(router, "/experts")}
          backLabel={t("common.back", { defaultValue: "Back" })}
          trailing={solid ? actions : <View style={styles.actionsPlate}>{actions}</View>}
        />
      </View>
    ) : null}
    </View>
  )
}


const PHOTO = 76
const OVERLAP = 40

const styles = StyleSheet.create({
  floating: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 20 },
  actionsPlate: { flexDirection: "row", borderRadius: radius.pill, backgroundColor: colors.surface },
  band: { borderRadius: 20, overflow: "hidden" },
  bandBleed: { borderRadius: 0, marginHorizontal: -24 },
  bandGlyph: { position: "absolute", left: 0, right: 0, bottom: -24, alignItems: "center", opacity: 0.25 },
  identity: { flexDirection: "row", gap: 14, marginTop: -OVERLAP, paddingHorizontal: 4, marginBottom: 16 },
  // The white ring lifts the photo off the band, as on a store's logo.
  photo: { width: PHOTO + 6, height: PHOTO + 6, borderRadius: (PHOTO + 6) / 2, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.surface, overflow: "hidden" },
  stats: { flexDirection: "row", gap: 8, marginBottom: 16 },
  stat: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  statValue: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  statLabel: { fontSize: typeSize.caption, color: colors.muted },
  skel: { backgroundColor: colors.neutralSurface },
  skelBar: { height: 14, borderRadius: 7, backgroundColor: colors.neutralSurface },
  identityRow: { flexDirection: "row", gap: 14, marginBottom: 20 },
  avatarWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    overflow: "hidden",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
  },
  identityBody: { flex: 1, minWidth: 0, marginTop: OVERLAP + 6, gap: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontSize: typeSize.headline, lineHeight: 26, fontWeight: "700", letterSpacing: -0.3, color: colors.text },
  headline: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  locRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  loc: { flexShrink: 1, fontSize: typeSize.meta, color: colors.muted },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
})
