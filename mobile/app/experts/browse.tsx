import { CatalogGrid } from "@/components/catalog-grid"
import { ExpertFiltersControl, NO_EXPERT_FILTERS, applyExpertFilters, expertFiltersFromParams, type ExpertFilters } from "@/components/expert-filters"
import { useMemo, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useLocalSearchParams } from "expo-router"
import { useTranslation } from "react-i18next"
import { Search } from "@/components/ui/line-icons"
import { Icon } from "@/components/ui/icon"
import { AppTextInput } from "@/components/app-text-input"
import { EmptyState } from "@/components/empty-state"
import { ExpertDirectoryCard } from "@/components/expert-catalog"
import { HubLinePageShell } from "@/components/hub-line-page-shell"
import { LoadError } from "@/components/load-error"
import { useExpertAreaFilter } from "@/lib/location"
import { useExpertProfiles } from "@/lib/use-expert-profiles"
import { useExpertCatalogServices } from "@/lib/use-expert-catalog-services"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { colors, radius, type as typeSize } from "@/lib/theme"

export default function ExpertsBrowseScreen() {
  const { t } = useTranslation("app")
  const { data, loading, error, revalidate } = useExpertProfiles()
  const { data: servicesData } = useExpertCatalogServices()
  const { profiles, services } = useExpertAreaFilter(data || [], servicesData || [])
  const [query, setQuery] = useState("")
  const params = useLocalSearchParams<Record<string, string>>()
  const [filters, setFilters] = useState<ExpertFilters>(() => expertFiltersFromParams(params))

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)

  const newest = useMemo(
    () => [...profiles].sort((a, b) => (b.created_at ? new Date(b.created_at).getTime() : 0) - (a.created_at ? new Date(a.created_at).getTime() : 0)),
    [profiles],
  )
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return applyExpertFilters(newest, services, filters).profiles.filter((p) => !needle || [p.display_name, p.headline, p.category].some((v) => (v || "").toLowerCase().includes(needle)))
  }, [newest, services, query, filters])

  const filtering = Boolean(query.trim()) || Object.values(filters).some(Boolean)
  const clear = () => {
    setQuery("")
    setFilters(NO_EXPERT_FILTERS)
  }

  return (
    <HubLinePageShell
      title={t("hub.expertsDirectoryTitle", { defaultValue: "All experts" })}
      subtitle={t("hub.expertsDirectorySubtitle", { defaultValue: "Browse every expert on Ciuna." })}
      backAriaLabel={t("hub.backToExperts", { defaultValue: "Back to experts" })}
      backHref="/experts"
    >
      <View style={styles.searchBox}>
        <Icon name="search" size={18} color={colors.muted} strokeWidth={2} />
        <AppTextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("experts.directory.search", { defaultValue: "Search experts" })}
          placeholderTextColor={colors.subtle}
          accessibilityLabel={t("experts.directory.search", { defaultValue: "Search experts" })}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {query ? (
          <Pressable onPress={() => setQuery("")} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("common.clear", { defaultValue: "Clear" })}>
            <Icon name="close" size={18} color={colors.muted} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>

      {profiles.length > 0 ? (
        <View style={styles.chips}>
          <ExpertFiltersControl profiles={newest} services={services} value={filters} onChange={setFilters} count="experts" />
        </View>
      ) : null}

      {!loading && profiles.length > 0 ? (
        <View style={styles.countRow}>
          <Text style={styles.count}>{t("experts.directory.count", { count: filtered.length, defaultValue: "Experts: {{count}}" })}</Text>
          {filtering ? (
            <Pressable onPress={clear} hitSlop={8} accessibilityRole="button">
              <Text style={styles.clear}>{t("experts.directory.clear", { defaultValue: "Clear filters" })}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {loading && profiles.length === 0 ? (
        <CatalogGrid style={styles.grid}>
          {Array.from({ length: 6 }).map((_, i) => (
            <View key={i} style={styles.skel} />
          ))}
        </CatalogGrid>
      ) : error && profiles.length === 0 ? (
        <LoadError onRetry={() => void revalidate()} />
      ) : profiles.length === 0 ? (
        <EmptyState glyph="expert" title={t("hub.expertsEmpty", { defaultValue: "No experts listed yet." })} />
      ) : filtered.length === 0 ? (
        <EmptyState art="search"
          title={t("experts.directory.noMatch", { defaultValue: "No experts match" })}
          body={t("experts.directory.noMatchBody", { defaultValue: "Try another name or category." })}
          actionLabel={t("experts.directory.clear", { defaultValue: "Clear filters" })}
          onAction={clear}
        />
      ) : (
        <CatalogGrid style={styles.grid}>
          {filtered.map((ex) => (
            <ExpertDirectoryCard key={ex.id} expert={ex} />
          ))}
        </CatalogGrid>
      )}
    </HubLinePageShell>
  )
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontSize: typeSize.body, color: colors.text, paddingVertical: 8 },
  chips: { paddingBottom: 12 },
  countRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  count: { fontSize: typeSize.meta, color: colors.muted },
  clear: { fontSize: typeSize.meta, fontWeight: "700", color: colors.primaryText },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  skel: { width: "48.5%", aspectRatio: 0.85, marginBottom: 12, borderRadius: 16, backgroundColor: colors.paper },
})
