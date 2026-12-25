import { SectionHeader } from "@/components/ui/section-header"
import { CatalogGrid } from "@/components/catalog-grid"
import { useMemo, useState } from "react"
import { ScrollView, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { hubServiceLineShellLabels } from "@ciuna/shared"
import { useHubServiceLine } from "@/lib/use-hub-service-line"
import { EmptyState } from "@/components/empty-state"
import { ExpertFeaturedChip, ExpertFeaturedSkeleton, ExpertServiceCard, ExpertServiceSkeleton } from "@/components/expert-catalog"
import { ExpertFiltersControl, NO_EXPERT_FILTERS, applyExpertFilters, expertFilterParams, type ExpertFilters } from "@/components/expert-filters"
import { HubLinePageShell } from "@/components/hub-line-page-shell"
import { useExpertCatalogServices } from "@/lib/use-expert-catalog-services"
import { useExpertProfiles } from "@/lib/use-expert-profiles"
import { useExpertAreaFilter } from "@/lib/location"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"

const FEATURED_PREVIEW = 8
const SERVICES_PREVIEW = 8

/**
 * Experts home, built like Food and Mart: one Filters button (what you need, how you meet, language, sort), a sliding
 * row of featured experts, then services.
 */
export default function ExpertsDirectory() {
  const router = useRouter()
  const { t, i18n } = useTranslation("app")
  const expertsLine = useHubServiceLine("experts")
  const labels = hubServiceLineShellLabels("experts", expertsLine, t, t("hub.expertsTitle", { defaultValue: "Experts" }), i18n.language)
  const { data: profilesData, loading: loadingProfiles, revalidate: revalidateProfiles } = useExpertProfiles()
  const { data: servicesData, loading: loadingServices, revalidate: revalidateServices } = useExpertCatalogServices()
  const { profiles, services } = useExpertAreaFilter(profilesData || [], servicesData || [])

  const revalidateAll = () => {
    revalidateProfiles()
    revalidateServices()
  }
  useFocusRevalidate(revalidateAll)
  useRevalidateOnForeground(revalidateAll)

  const newest = useMemo(
    () => [...profiles].sort((a, b) => (b.created_at ? new Date(b.created_at).getTime() : 0) - (a.created_at ? new Date(a.created_at).getTime() : 0)),
    [profiles],
  )
  const loading = (loadingProfiles && profiles.length === 0) || (loadingServices && services.length === 0)

  const [filters, setFilters] = useState<ExpertFilters>(NO_EXPERT_FILTERS)
  const shown = useMemo(() => applyExpertFilters(newest, services, filters), [newest, services, filters])
  const shownFeatured = shown.profiles.slice(0, FEATURED_PREVIEW)
  const shownServices = shown.services.slice(0, SERVICES_PREVIEW)
  // "All experts" and "All services" keep what was chosen here.
  const openList = (pathname: string) => router.push({ pathname, params: expertFilterParams(filters) } as never)

  return (
    <HubLinePageShell
      title={labels.title}
      backAriaLabel={t("hub.backToHub", { defaultValue: "Back to Hub" })}
      searchLine="experts"
      locationPicker
    >
      {/* MobileExperts: Filters, one sliding row of featured people, then services. */}
      {loading ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railContent}>
            {Array.from({ length: 3 }).map((_, i) => (
              <ExpertFeaturedSkeleton key={i} />
            ))}
          </ScrollView>
          <CatalogGrid style={styles.grid}>
            {Array.from({ length: 4 }).map((_, i) => (
              <ExpertServiceSkeleton key={i} />
            ))}
          </CatalogGrid>
        </>
      ) : profiles.length === 0 && services.length === 0 ? (
        <EmptyState glyph="expert" title={t("hub.expertsServicesEmpty", { defaultValue: "No services listed yet." })} />
      ) : (
        <>
          <View style={styles.filters}>
            <ExpertFiltersControl profiles={newest} services={services} value={filters} onChange={setFilters} count="all" />
          </View>
          {shownFeatured.length === 0 && shownServices.length === 0 ? (
            <EmptyState
              art="search"
              title={t("hub.noMatch", { defaultValue: "No matches" })}
              body={t("hub.noMatchBody", { defaultValue: "Try another name or filter." })}
              actionLabel={t("hub.clearFilters", { defaultValue: "Clear filters" })}
              onAction={() => setFilters(NO_EXPERT_FILTERS)}
            />
          ) : null}
          {shownFeatured.length > 0 ? (
            <View style={styles.block}>
              <SectionHeader title={t("hub.expertsFeaturedHeading", { defaultValue: "Featured" })} actionLabel={t("hub.expertsSeeAll", { defaultValue: "All experts" })} onAction={() => openList("/experts/browse")} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railContent}>
                {shownFeatured.map((ex) => (
                  <ExpertFeaturedChip key={ex.id} expert={ex} />
                ))}
              </ScrollView>
            </View>
          ) : null}
          {shownServices.length > 0 ? (
            <View style={styles.block}>
              <SectionHeader title={t("experts.discover.servicesHeading", { defaultValue: "Services" })} actionLabel={t("experts.discover.allServices", { defaultValue: "All services" })} onAction={() => openList("/experts/services")} />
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
  filters: { marginBottom: 16 },
  // Runs to the screen edges inside the padded page, like the Stores row in Food and Mart.
  rail: { marginHorizontal: -20 },
  railContent: { gap: 12, paddingHorizontal: 20, paddingBottom: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
})
