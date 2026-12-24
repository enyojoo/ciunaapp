import { SectionHeader } from "@/components/ui/section-header"
import { CatalogGrid } from "@/components/catalog-grid"
import { useRef } from "react"
import { ScrollView, Linking } from "react-native"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native"
import { StatusBar } from "expo-status-bar"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { FavouriteHeart } from "@/components/favourite-heart"
import { RatingLine, ReviewsSection } from "@/components/reviews-section"
import { useReviews } from "@/lib/use-reviews"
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
import { languageName } from "@/lib/language-name"
import { Avatar } from "@/components/avatar"
import { Button } from "@/components/ui/button"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { Chip } from "@/components/ui/chip"
import { formatCardPrice } from "@/lib/money"
import { expertBookPath } from "@/components/expert-catalog"
import { colors, radius, type as typeSize } from "@/lib/theme"

/**
 * Expert profile — same plain native header as a product/store screen, not the orange gradient
 * hero: the gradient is reserved for service-line screens (Home → Experts). A real profile-style
 * body underneath: a proper avatar, name, headline/category, location, bio, then bookable services.
 */
function ExpertProfileBody() {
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



  const bio = (profile?.bio || "").trim()
  const meeting = (profile?.meeting_hint || "").trim()
  const showBioFrame = Boolean(bio || meeting)
  const category = (profile?.category || "").trim()
  const location = (profile?.service_area || "").trim()
  const languages = profile?.languages ?? []
  const credentials = profile?.credentials ?? []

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
    else scrollRef.current?.scrollTo({ y: Math.max(servicesY.current - 12, 0), animated: true })
  }

  if (loading && !profile) {
    return (
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <StatusBar style="dark" />
        <View style={styles.identityRow} accessibilityLabel={t("common.loading", { defaultValue: "Loading" })}>
          <View style={[styles.avatarWrap, styles.skel]} />
          <View style={styles.identityBody}>
            <View style={[styles.skelBar, { width: "60%", height: 22 }]} />
            <View style={[styles.skelBar, { width: "80%", marginTop: 10 }]} />
            <View style={[styles.skelBar, { width: "40%", marginTop: 10 }]} />
          </View>
        </View>
        <View style={[styles.skelBar, { height: 96, marginTop: 20, borderRadius: 16 }]} />
        <View style={[styles.skelBar, { height: 96, marginTop: 12, borderRadius: 16 }]} />
      </ScreenScroll>
    )
  }

  if (error && !profile && !(error instanceof Error && error.message === EXPERT_NOT_FOUND)) {
    return (
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <StatusBar style="dark" />
        <LoadError onRetry={() => void revalidate()} />
      </ScreenScroll>
    )
  }

  if (notFound || !profile) {
    return (
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <StatusBar style="dark" />
        <EmptyState glyph="expert"
          title={t("hub.expertNotFound", { defaultValue: "Expert not found" })}
          actionLabel={t("hub.expertsAll", { defaultValue: "All experts" })}
          onAction={() => router.replace("/experts" as never)}
        />
      </ScreenScroll>
    )
  }

  return (
    <View style={{ flex: 1 }}>
    <ScreenScroll scrollRef={scrollRef} edges={["left", "right"]} contentStyle={{ ...NARROW_COLUMN, paddingBottom: 112 }}>
      <StatusBar style="dark" />
      {/* MobileExperts profile: centred hero, stat strip, language chips, then the bio and services. */}
      <View style={styles.hero}>
        <View>
          <Avatar name={profile.display_name} uri={profile.image_url} size={88} />
          {profile.is_verified ? (
            <View style={styles.heroTick}>
              <VerifiedBadge size={22} kind="expert" tier={profile.verification_tier} explain />
            </View>
          ) : null}
        </View>
        <View style={styles.nameRow}>
          <Text style={styles.name}>
            {profile.display_name}
          </Text>
          {profile.slug ? <ShareButton url={expertLink(profile.slug)} title={profile.display_name} /> : null}
        </View>
        {[profile.headline || category, location].filter(Boolean).length > 0 ? (
          <Text style={styles.headline}>
            {[profile.headline || category, location].filter(Boolean).join(" · ")}
          </Text>
        ) : null}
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

      {languages.length > 0 ? (
        <View style={styles.langRow}>
          {languages.map((l) => (
            <Chip key={l} label={languageName(l, i18n.language)} />
          ))}
        </View>
      ) : null}

      {profile.intro_video_url ? (
        <Button variant="secondary" label={t("experts.profile.introVideo", { defaultValue: "Watch intro video" })} onPress={() => void Linking.openURL(profile.intro_video_url as string)} />
      ) : null}

      {profile.slug ? <ExpertAvailabilityCard slug={profile.slug} /> : null}

      {credentials.length > 0 ? (
        <View style={styles.detailsFrame}>
          {profile.years_experience ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailValue}>{t("experts.profile.yearsExp", { n: profile.years_experience, defaultValue: "{{n}} years of experience" })}</Text>
            </View>
          ) : null}
          {credentials.length > 0 ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("experts.profile.credentials", { defaultValue: "Credentials" })}</Text>
              {credentials.map((c, i) => (
                <Text key={i} style={styles.detailValue}>
                  {[c.title, c.issuer, c.year].filter(Boolean).join(" · ")}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {showBioFrame ? (
        <View style={styles.bioFrame}>
          {bio ? <Text style={styles.bio}>{bio}</Text> : null}
          {meeting ? <Text style={[styles.meeting, bio ? styles.meetingRule : null]}>{meeting}</Text> : null}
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
    </View>
  )
}


/** Same top bar as the hub screens: back chip and the favourite heart. */
export default function ExpertProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { data } = useExpertProfile(slug)
  const profileId = data?.profile?.id ?? null
  return (
    <View style={{ flex: 1 }}>
      <HubTopBar
        backHref="/experts"
        trailing={profileId ? <FavouriteHeart type="expert" id={profileId} placement="bar" /> : null}
      />
      <ExpertProfileBody />
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: 6, marginBottom: 16 },
  heroTick: { position: "absolute", right: -2, bottom: -2, borderRadius: 12, backgroundColor: colors.surface },
  stats: { flexDirection: "row", gap: 8, marginBottom: 16 },
  stat: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  statValue: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  statLabel: { fontSize: typeSize.caption, color: colors.muted },
  langRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginBottom: 16 },
  skel: { backgroundColor: colors.neutralSurface },
  skelBar: { height: 14, borderRadius: 7, backgroundColor: colors.neutralSurface },
  initialWrap: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryTint },
  initial: { fontSize: typeSize.largeTitle, fontWeight: "700", color: colors.primaryText },
  // A plain 40px icon button in the top bar, the same size as the back chip.
  center: { paddingVertical: 60, alignItems: "center" },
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
  avatar: { width: "100%", height: "100%" },
  identityBody: { flex: 1, minWidth: 0, justifyContent: "center", gap: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, flexWrap: "wrap" },
  detailsFrame: { marginBottom: 16, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 16, gap: 12 },
  detailRow: { gap: 2 },
  detailLabel: { fontSize: typeSize.caption, fontWeight: "600", color: colors.muted },
  detailValue: { fontSize: typeSize.body, lineHeight: 22, color: colors.text },
  name: { flexShrink: 1, fontSize: 24, textAlign: "center", fontWeight: "700", letterSpacing: -0.3, color: colors.text },
  headline: { fontSize: typeSize.body, color: colors.muted, textAlign: "center" },
  category: { fontSize: typeSize.meta, fontWeight: "600", color: colors.primary },
  locRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  loc: { flexShrink: 1, fontSize: typeSize.meta, color: colors.muted },
  bioFrame: {
    marginBottom: 24,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  bio: { fontSize: typeSize.body, lineHeight: 22, color: colors.text },
  meeting: { fontSize: typeSize.body, lineHeight: 22, color: colors.muted },
  meetingRule: { marginTop: 16, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
})
