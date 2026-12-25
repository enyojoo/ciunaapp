import { CatalogGrid } from "@/components/catalog-grid"
import { useMemo, useState } from "react"
import { StyleSheet, View } from "react-native"
import { useLocalSearchParams } from "expo-router"
import { useTranslation } from "react-i18next"
import { DirectoryCount, DirectorySearch, directoryStyles } from "@/components/directory-filters"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { ExpertServiceCard, ExpertServiceSkeleton } from "@/components/expert-catalog"
import { HubLinePageShell } from "@/components/hub-line-page-shell"
import { ExpertFiltersControl, NO_EXPERT_FILTERS, applyExpertFilters, expertFiltersFromParams, type ExpertFilters } from "@/components/expert-filters"
import { useExpertAreaFilter } from "@/lib/location"
import { useExpertProfiles } from "@/lib/use-expert-profiles"
import { useExpertCatalogServices } from "@/lib/use-expert-catalog-services"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"

export default function ExpertsServicesScreen() {
  const { t } = useTranslation("app")
  const { data, loading, error, revalidate } = useExpertCatalogServices()
  const { data: profilesData } = useExpertProfiles()
  const { profiles, services } = useExpertAreaFilter(profilesData || [], data || [])
  const [query, setQuery] = useState("")
  const params = useLocalSearchParams<Record<string, string>>()
  const [filters, setFilters] = useState<ExpertFilters>(() => expertFiltersFromParams(params))
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return applyExpertFilters(profiles, services, filters).services.filter((s) => !needle || [s.title, s.short_description, s.expert?.display_name].some((x) => (x || "").toLowerCase().includes(needle)))
  }, [profiles, services, query, filters])
  const filtering = Boolean(query.trim()) || Object.values(filters).some(Boolean)
  const clear = () => {
    setQuery("")
    setFilters(NO_EXPERT_FILTERS)
  }

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)

  return (
    <HubLinePageShell
      title={t("experts.discover.allServices", { defaultValue: "All services" })}
      backAriaLabel={t("hub.backToExperts", { defaultValue: "Back to experts" })}
      backHref="/experts"
    >
      {services.length > 0 ? (
        <>
          <DirectorySearch value={query} onChange={setQuery} placeholder={t("hub.searchServices", { defaultValue: "Search services" })} />
          <View style={directoryStyles.chips}>
            <ExpertFiltersControl profiles={profiles} services={services} value={filters} onChange={setFilters} count="services" />
          </View>
          <DirectoryCount count={filtered.length} filtering={filtering} onClear={clear} />
        </>
      ) : null}
      {loading && services.length === 0 ? (
        <CatalogGrid style={styles.grid}>
          {Array.from({ length: 6 }).map((_, i) => (
            <ExpertServiceSkeleton key={i} />
          ))}
        </CatalogGrid>
      ) : services.length === 0 && error && !data ? (
        <LoadError onRetry={() => void revalidate()} />
      ) : services.length === 0 ? (
        <EmptyState glyph="expert" title={t("hub.expertsServicesEmpty", { defaultValue: "No services listed yet." })} />
      ) : filtered.length === 0 ? (
        <EmptyState art="search"
          title={t("hub.noMatch", { defaultValue: "No matches" })}
          body={t("hub.noMatchBody", { defaultValue: "Try another name or filter." })}
          actionLabel={t("hub.clearFilters", { defaultValue: "Clear filters" })}
          onAction={clear}
        />
      ) : (
        <CatalogGrid style={styles.grid}>
          {filtered.map((s) => (
            <ExpertServiceCard key={s.id} service={s} />
          ))}
        </CatalogGrid>
      )}
    </HubLinePageShell>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
})
