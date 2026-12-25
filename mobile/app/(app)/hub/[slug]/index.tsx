import { StoreLayout } from "@/components/store-layout"
import { CatalogGrid } from "@/components/catalog-grid"
import { useEffect, useMemo, useState } from "react"
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native"
import { Redirect, useLocalSearchParams, useRouter } from "expo-router"
import { Icon } from "@/components/ui/icon"
import { useTranslation } from "react-i18next"
import { hubServiceLineShellLabels, ruCityLabel, splitForDiscovery } from "@ciuna/shared"
import { useHubServiceLine } from "@/lib/use-hub-service-line"
import { MyCommunitiesPrompt } from "@/components/my-communities"
import { NoStoresHere } from "@/components/no-stores-here"
import { CatalogProducts } from "@/components/catalog-products"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { noStoreDelivers } from "@/lib/delivery-line"
import { HubCartBar } from "@/components/hub-cart-bar"
import { HubCartHeaderButton } from "@/components/hub-cart-header-button"
import { HubLinePageShell } from "@/components/hub-line-page-shell"
import { SearchEntryField } from "@/components/search-entry"
import { StoreGridCard, StoreGridSkeleton } from "@/components/store-item"
import { prefetchYooKassaWidgetScript } from "@/components/yookassa-checkout-widget"
import { attachVendorsToProducts, sortHubCatalogProducts } from "@/lib/hub-catalog"
import {
  hubMarketplaceProductsPath,
  hubMarketplaceStoresPath,
  hubMarketplaceVendorPath,
  hubProductDetailPath,
  isHubMarketplaceSlug,
  isHubExpertsSlug,
  isHubSendSlug,
} from "@/lib/hub"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useLocationCity, useLocationFilter } from "@/lib/location"
import { useHubCatalog } from "@/lib/use-hub-catalog"
import { prefetchRoute } from "@/lib/prefetch-route"
import { FiltersControl, NO_FILTERS, applyStoreFilters, type CatalogFilters } from "@/components/catalog-filters"
import { HubCategoryRow, useHubCategoryCounts } from "@/components/hub-categories"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { colors, textStyles, type as typeSize } from "@/lib/theme"

const STORES_PREVIEW = 6
const PRODUCTS_PREVIEW = 8

export default function HubLineCatalog() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const line = String(slug || "").toLowerCase()
  const { t, i18n } = useTranslation("app")
  const router = useRouter()
  const serviceLine = useHubServiceLine(line)
  const labels = hubServiceLineShellLabels(line, serviceLine, t, line, i18n.language)
  const marketplace = isHubMarketplaceSlug(line)
  const engineRedirect = isHubExpertsSlug(line) ? "/experts" : isHubSendSlug(line) ? "/send" : null
  const backAria = t("hub.backToHub", { defaultValue: "Back to Hub" })

  useEffect(() => {
    if (marketplace) prefetchYooKassaWidgetScript()
  }, [marketplace])

  const { data, loading, error, refreshing, refresh, revalidate } = useHubCatalog(
    engineRedirect ? "" : line,
    marketplace,
  )
  const allProducts = data?.products || []
  const allVendors = data?.vendors || []
  const located = useLocationFilter(allVendors, allProducts)
  const [filters, setFilters] = useState<CatalogFilters>(NO_FILTERS)
  const vendors = useMemo(() => applyStoreFilters(located.vendors, filters), [located.vendors, filters])
  const products = useMemo(() => (filters.how === "any" ? located.products : located.products.filter((p) => !p.vendor_id || vendors.some((v) => v.id === p.vendor_id))), [located.products, vendors, filters.how])

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)

  const catalogProducts = useMemo(() => attachVendorsToProducts(products, vendors, line), [products, vendors, line])
  const previewProducts = useMemo(
    () => (marketplace ? sortHubCatalogProducts(catalogProducts, located.first).slice(0, PRODUCTS_PREVIEW) : catalogProducts),
    [catalogProducts, marketplace, located.first],
  )
  const previewVendors = vendors.slice(0, STORES_PREVIEW)
  const categoryCounts = useHubCategoryCounts(catalogProducts, line === "mart" ? "mart" : "food")
  const [category, setCategory] = useState("")
  const storesLoading = loading && vendors.length === 0
  // The shopper's communities get the Stores row; the rest get their own row below. Not while looking at one community or sorting by rating.
  const today = new Date().toDateString()
  const rows = useMemo(
    () => (located.community || filters.sort !== "recommended" ? { main: vendors, discover: [] } : splitForDiscovery(vendors, located.mine, today)),
    [vendors, located.community, located.mine, filters.sort, today],
  )

  const city = useLocationCity().city
  const { i18n: i18nx } = useTranslation()
  const cityName = city ? ruCityLabel(city, i18nx.language || "en") : ""

  // Stores exist, but none for the chosen city and community.
  const nothingHere = marketplace && !loading && allVendors.length > 0 && located.vendors.length === 0

  const storesGrid = storesLoading ? (
    <CatalogGrid style={styles.storesGrid}>
      {Array.from({ length: 4 }).map((_, i) => (
        <StoreGridSkeleton key={i} />
      ))}
    </CatalogGrid>
  ) : vendors.length === 0 && error ? (
    <LoadError onRetry={() => void revalidate()} />
  ) : vendors.length === 0 ? (
    <Text style={styles.storesEmpty}>
      {allVendors.length > 0 ? t("hub.noStoresForFilter") : t("hub.marketplaceNoVendors", { defaultValue: "No stores yet. Check back soon." })}
    </Text>
  ) : (
    // Two-column cards (MobileCatalog): each says how the store gets orders to you.
    <CatalogGrid style={styles.storesGrid}>
      {vendors.map((v) => (
        <StoreGridCard key={v.id} vendor={v} onPress={() => router.push(hubMarketplaceVendorPath(line, v.slug) as never)} />
      ))}
    </CatalogGrid>
  )

  // Food home is the stores (MobileCatalog); Mart home is the product grid under a row of categories.
  const catalog = (
    <>
      {marketplace && catalogProducts.length > 0 ? (
        <View style={styles.catBlock}>
          <HubCategoryRow line={line as "food" | "mart"} counts={categoryCounts} />
        </View>
      ) : null}
      {marketplace && !nothingHere ? <MyCommunitiesPrompt line={line as "food" | "mart"} /> : null}
      {nothingHere ? <NoStoresHere /> : null}
      {marketplace && !nothingHere ? (
        <View style={styles.filtersRow}>
          <FiltersControl vendors={located.vendors} value={filters} onChange={setFilters} />
        </View>
      ) : null}
      {marketplace && noStoreDelivers(vendors) && line === "food" ? (
        <View style={styles.noDelivery} accessibilityRole="alert">
          <Text style={styles.noDeliveryTitle}>{t("hub.noDeliveryTitle", { defaultValue: "No stores deliver yet" })}</Text>
          <Text style={styles.noDeliveryBody}>{t("hub.noDeliveryBody", { defaultValue: "These stores offer pickup. Delivery will appear here as stores open it." })}</Text>
        </View>
      ) : null}
      {marketplace && (storesLoading || vendors.length > 0) ? (
        <View style={styles.storesBlock}>
          <View style={styles.storesHead}>
            <Text style={styles.storesTitle}>{cityName ? t("hub.storesFor", { city: cityName, defaultValue: "Stores for {{city}}" }) : t("hub.marketplaceStoresHeading", { defaultValue: "Stores" })}</Text>
            <Pressable
              onHoverIn={() => prefetchRoute(hubMarketplaceStoresPath(line))}
              onPressIn={() => prefetchRoute(hubMarketplaceStoresPath(line))}
              onPress={() => router.push(hubMarketplaceStoresPath(line) as never)}
              hitSlop={8}
              style={styles.seeAllHit}
              accessibilityRole="button"
            >
              <Text style={styles.seeAll}>{t("hub.allStores", { defaultValue: "All Stores" })}</Text>
              <Icon name="chevronRight" size={16} color={colors.primary} strokeWidth={2.2} />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storesRail} style={styles.storesBleed}>
            {storesLoading
              ? Array.from({ length: 3 }).map((_, i) => <View key={i} style={{ width: 176 }}><StoreGridSkeleton /></View>)
              : rows.main.slice(0, STORES_PREVIEW).map((v) => <StoreGridCard key={v.id} rail vendor={v} onPress={() => router.push(hubMarketplaceVendorPath(line, v.slug) as never)} />)}
          </ScrollView>
        </View>
      ) : null}
      {rows.discover.length > 0 ? (
        <View style={styles.storesBlock}>
          <View style={styles.storesHead}>
            <Text style={styles.storesTitle}>{t("hub.discoverCommunities", { defaultValue: "Discover other communities" })}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storesRail} style={styles.storesBleed}>
            {rows.discover.map((v) => (
              <StoreGridCard
                key={v.id}
                rail
                vendor={v}
                note={(v.communities || []).map((c) => t(`hub.community_${c}`, { defaultValue: c })).join(", ")}
                onPress={() => router.push(hubMarketplaceVendorPath(line, v.slug) as never)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
      {marketplace && !nothingHere ? (
        <View style={[styles.storesHead, { marginTop: 8 }]}>
          <Text style={styles.storesTitle}>{t("hub.marketplaceProductsHeading", { defaultValue: "Products" })}</Text>
          <Pressable
            onHoverIn={() => prefetchRoute(hubMarketplaceProductsPath(line))}
            onPressIn={() => prefetchRoute(hubMarketplaceProductsPath(line))}
            onPress={() => router.push(hubMarketplaceProductsPath(line) as never)}
            hitSlop={8}
            style={styles.seeAllHit}
            accessibilityRole="button"
          >
            <Text style={styles.seeAll}>{t("hub.allProducts", { defaultValue: "All Products" })}</Text>
            <Icon name="chevronRight" size={16} color={colors.primary} strokeWidth={2.2} />
          </Pressable>
        </View>
      ) : null}
      {!nothingHere ? (
        <CatalogProducts
          products={marketplace ? catalogProducts : previewProducts}
          hideHeading={marketplace}
          loading={loading}
          category={category}
          onCategoryChange={setCategory}
          hideChips={marketplace}
          firstStores={located.first}
          showVendor
          onProductPress={(p) => router.push(hubProductDetailPath(line, p.id) as never)}
          onVendorPress={(p) => {
            const vendorSlug = p.vendor?.slug
            if (vendorSlug) router.push(hubMarketplaceVendorPath(line, vendorSlug) as never)
          }}
          cartLineSlug={marketplace ? (line as "food" | "mart") : undefined}
        />
      ) : null}
    </>
  )

  if (engineRedirect) return <Redirect href={engineRedirect as never} />

  if (!marketplace && !loading && products.length === 0 && !error) {
    return (
      <HubLinePageShell title={labels.title} subtitle={labels.subtitle} backAriaLabel={backAria}>
        <EmptyState glyph="store"
          title={t("hub.unavailableTitle", { defaultValue: "Unavailable" })}
          body={t("hub.serviceUnavailable", { defaultValue: "This service is currently unavailable." })}
        />
      </HubLinePageShell>
    )
  }

  return (
    <StoreLayout line={line}>
      <HubLinePageShell
        title={labels.title}
        backAriaLabel={backAria}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />
        }
        communityPicker={marketplace ? (line as "food" | "mart") : undefined}
        locationPicker={marketplace}
        trailingAction={marketplace ? <HubCartHeaderButton lineSlug={line as "food" | "mart"} /> : undefined}
      >
        {catalog}
      </HubLinePageShell>
      {marketplace ? <HubCartBar lineSlug={line as "food" | "mart"} /> : null}
    </StoreLayout>
  )
}

const styles = StyleSheet.create({
  catBlock: { gap: 12, marginBottom: 24 },
  noDelivery: { marginBottom: 16, padding: 14, gap: 4, borderRadius: 16, borderWidth: 1, borderColor: colors.warningBorder, backgroundColor: colors.warningSurface },
  noDeliveryTitle: { fontSize: typeSize.label, fontWeight: "700", color: colors.warningText },
  noDeliveryBody: { fontSize: typeSize.meta, lineHeight: 18, color: colors.warningText },
  filtersRow: { marginBottom: 12 },
  storesBlock: {
    marginTop: 8, marginBottom: 16 },
  storesRail: { gap: 12, paddingHorizontal: 20, paddingBottom: 4 },
  storesBleed: { marginHorizontal: -20 },
  storesHead: { marginBottom: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  storesTitle: { ...textStyles.headline, color: colors.text },
  seeAllHit: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingLeft: 12,
  },
  seeAll: { ...textStyles.listTitle, color: colors.primary },
  storesGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  storesRow: { gap: 12, paddingRight: 8, paddingVertical: 2 },
  storesEmpty: { paddingVertical: 8, fontSize: typeSize.meta, color: colors.muted },
})
