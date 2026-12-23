import { CatalogGrid } from "@/components/catalog-grid"
import { useMemo, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { ChevronRight } from "lucide-react-native"
import { useTranslation } from "react-i18next"
import { hubServiceLineShellLabels } from "@ciuna/shared"
import { useHubServiceLine } from "@/lib/use-hub-service-line"
import { EmptyState } from "@/components/empty-state"
import { ExpertFeaturedChip, ExpertServiceCard } from "@/components/expert-catalog"
import { useCategoryCounts } from "@/components/expert-categories"
import { mainCategories, mainCategoryTitle, expertMainCategory, serviceMainCategory, type MainCategoryId } from "@/lib/expert-category"
import { usePlatformCategories } from "@/lib/platform-lists"
import { ChipRow } from "@/components/ui/chip"
import { HubLinePageShell } from "@/components/hub-line-page-shell"
import { Skeleton } from "@/components/ui"
import { useExpertCatalogServices } from "@/lib/use-expert-catalog-services"
import { useExpertProfiles } from "@/lib/use-expert-profiles"
import { useExpertAreaFilter } from "@/lib/location"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { colors, radius, type as typeSize } from "@/lib/theme"

const FEATURED_PREVIEW = 8
const SERVICES_PREVIEW = 8

/**
 * Experts home: start from the need ("Documents and visas", "Study and language", …), then meet featured experts.
 * Each need opens a page with its experts and services, so nobody has to guess what an expert does from a name.
 */
export default function ExpertsDirectory() {
  const router = useRouter()
  const { t, i18n } = useTranslation("app")
  const expertsLine = useHubServiceLine("experts")
  const labels = hubServiceLineShellLabels("experts", expertsLine, t, t("hub.expertsTitle", { defaultValue: "Experts" }), i18n.language)
  const { data: profilesData, loading: loadingProfiles, revalidate: revalidateProfiles } = useExpertProfiles()
  const { data: servicesData, loading: loadingServices, revalidate: revalidateServices } = useExpertCatalogServices()
  const { profiles, services } = useExpertAreaFilter(profilesData || [], servicesData || [])
  const counts = useCategoryCounts(profiles, services)

  const revalidateAll = () => {
    revalidateProfiles()
    revalidateServices()
  }
  useFocusRevalidate(revalidateAll)
  useRevalidateOnForeground(revalidateAll)

  const featured = useMemo(
    () =>
      [...profiles]
        .sort((a, b) => (b.created_at ? new Date(b.created_at).getTime() : 0) - (a.created_at ? new Date(a.created_at).getTime() : 0))
        .slice(0, FEATURED_PREVIEW),
    [profiles],
  )
  const loading = (loadingProfiles && profiles.length === 0) || (loadingServices && services.length === 0)

  const lists = usePlatformCategories()
  const [cat, setCat] = useState<MainCategoryId | "all">("all")
  const chips = useMemo(
    () => [
      { id: "all" as const, label: t("experts.discover.all", { defaultValue: "All" }) },
      ...mainCategories().filter((c) => { const n = counts.get(c.id); return n && (n.experts > 0 || n.services > 0) }).map((c) => ({ id: c.id, label: mainCategoryTitle(t, c.id, i18n.language) })),
    ],
    [counts, t, i18n.language, lists],
  )
  const shownFeatured = cat === "all" ? featured : featured.filter((p) => expertMainCategory(p) === cat)
  const shownServices = (cat === "all" ? services : services.filter((s) => serviceMainCategory(s) === cat)).slice(0, SERVICES_PREVIEW)

  return (
    <HubLinePageShell
      title={labels.title}
      backAriaLabel={t("hub.backToHub", { defaultValue: "Back to Hub" })}
      searchLine="experts"
      locationPicker
    >
      {/* MobileExperts: need chips, featured people, then services as rows. */}
      {loading ? (
        <View style={styles.block}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} width="100%" height={84} rounded={radius.card} />
          ))}
        </View>
      ) : profiles.length === 0 && services.length === 0 ? (
        <EmptyState title={t("hub.expertsServicesEmpty", { defaultValue: "No services listed yet." })} />
      ) : (
        <>
          <View style={styles.bleed}>
            <ChipRow inset={20} options={chips} value={cat} onChange={setCat} accessibilityLabel={t("experts.discover.needHeading", { defaultValue: "What do you need?" })} />
          </View>
          {shownFeatured.length > 0 ? (
            <View style={styles.block}>
              <View style={styles.head}>
                <Text style={styles.heading}>{t("hub.expertsFeaturedHeading", { defaultValue: "Featured" })}</Text>
                <Pressable onPress={() => router.push("/experts/browse" as never)} hitSlop={8} style={styles.seeAllHit} accessibilityRole="button" accessibilityLabel={t("hub.expertsSeeAll", { defaultValue: "All experts" })}>
                  <Text style={styles.seeAll}>{t("hub.expertsSeeAll", { defaultValue: "All experts" })}</Text>
                  <ChevronRight size={16} color={colors.primaryText} strokeWidth={2.2} />
                </Pressable>
              </View>
              <CatalogGrid style={styles.grid}>
                {shownFeatured.slice(0, 4).map((ex) => (
                  <ExpertFeaturedChip key={ex.id} expert={ex} grid />
                ))}
              </CatalogGrid>
            </View>
          ) : null}
          {shownServices.length > 0 ? (
            <View style={styles.block}>
              <View style={styles.head}>
                <Text style={styles.heading}>{t("experts.discover.servicesHeading", { defaultValue: "Services" })}</Text>
                <Pressable onPress={() => router.push("/experts/services" as never)} hitSlop={8} style={styles.seeAllHit} accessibilityRole="button" accessibilityLabel={t("experts.discover.allServices", { defaultValue: "All services" })}>
                  <Text style={styles.seeAll}>{t("experts.discover.allServices", { defaultValue: "All services" })}</Text>
                  <ChevronRight size={16} color={colors.primaryText} strokeWidth={2.2} />
                </Pressable>
              </View>
              <CatalogGrid style={styles.grid}>
                {shownServices.map((s) => (
                  <ExpertServiceCard key={s.id} service={s} />
                ))}
              </CatalogGrid>
            </View>
          ) : null}
        </>
      )}
    </HubLinePageShell>
  )
}

const styles = StyleSheet.create({
  block: { marginBottom: 28, gap: 12 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heading: { fontSize: typeSize.headline, lineHeight: 25, fontWeight: "700", color: colors.text },
  seeAllHit: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 2, paddingLeft: 12 },
  seeAll: { fontSize: typeSize.listTitle, fontWeight: "600", color: colors.primaryText },
  // Rows that run to the screen edge inside the padded page.
  bleed: { marginHorizontal: -20, marginBottom: 12 },
  people: { gap: 10 },
  svcGroup: { borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: "hidden" },
  strip: { gap: 12, paddingHorizontal: 20, paddingVertical: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
})
