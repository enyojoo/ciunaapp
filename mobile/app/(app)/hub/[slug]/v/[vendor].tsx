import { StoreLayout } from "@/components/store-layout"
import { LinearGradient } from "expo-linear-gradient"
import { tileArtFor } from "@/components/tile"
import { Image, StyleSheet, Text, View } from "react-native"
import { StatusBar } from "expo-status-bar"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useMemo, useState } from "react"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useWindowDimensions } from "react-native"
import { NAV_BAR_HEIGHT, NavBar } from "@/components/ui/nav-bar"
import { goBack } from "@/components/hub-line-page-shell"
import { FilterChips } from "@/components/filter-chips"
import { catalogCategories } from "@/lib/hub-catalog"
import { useOptionalResponsiveLayout } from "@/lib/responsive-layout"
import { coverHeight } from "@/components/store-header"
import { useTranslation } from "react-i18next"
import { Icon } from "@/components/ui/icon"
import { VerifiedBadge } from "@/components/verified-badge"
import { FavouriteHeart } from "@/components/favourite-heart"
import { ShareButton } from "@/components/share-button"
import { storeLink } from "@/lib/share-link"
import { RatingLine, ReviewsSection } from "@/components/reviews-section"
import { useReviews } from "@/lib/use-reviews"
import { CatalogProducts } from "@/components/catalog-products"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { HubCartBar } from "@/components/hub-cart-bar"
import { HubCartHeaderButton } from "@/components/hub-cart-header-button"
import { ScreenScroll } from "@/components/screen"
import { hubLineHomePath, hubProductDetailPath, isHubMarketplaceSlug } from "@/lib/hub"
import { HubTopBar } from "@/components/hub-top-bar"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useHubVendorStorefront } from "@/lib/use-hub-vendor"
import { AboutCard } from "@/components/about-card"
import { languageName } from "@/lib/language-name"
import { StoreHeader } from "@/components/store-header"
import { formatCardPrice } from "@/lib/money"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import type { HubVendor } from "@/lib/types"
import { STORE_COLUMN } from "@/lib/layout-metrics"
import { colors, radius, type as typeSize } from "@/lib/theme"

/**
 * Store profile — same header treatment as the product screen (plain native header, not the
 * orange gradient hero): the gradient is reserved for the service-line screens (Home → Food/Mart).
 * A vendor storefront and an expert profile are both "somewhere you land and stay a while", not a
 * browsing entry point, so they get the richer, quieter, profile-style treatment instead.
 */
export default function VendorScreen() {
  const { slug, vendor: vendorParam } = useLocalSearchParams<{ slug: string; vendor: string }>()
  const line = String(slug || "").toLowerCase()
  const vendorSlug = String(vendorParam || "")
  const router = useRouter()
  const { t, i18n } = useTranslation("app")
  const { data, loading, error, revalidate } = useHubVendorStorefront(line, vendorSlug)
  const products = data?.products || []
  const vendor = data?.vendor || null
  const notFound = !loading && (Boolean(error) || (!vendor && products.length === 0))

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)

  const cartMode = isHubMarketplaceSlug(line)
  const vendorId = (vendor as (HubVendor & { id?: string }) | null)?.id ?? null

  // Phones: the bar floats clear over the cover and turns solid, with the store name, once the cover has gone.
  const layout = useOptionalResponsiveLayout()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const overCover = !layout?.showSidebarShell && (layout?.mode ?? "mobile") === "mobile"
  const [solid, setSolid] = useState(false)
  const [category, setCategory] = useState("")
  const [chipsAt, setChipsAt] = useState(0)
  const [pinned, setPinned] = useState(false)
  const categories = useMemo(() => catalogCategories(products, category), [products, category])
  const onScrollY = (y: number) => {
    if (overCover) setSolid(y > coverHeight(width) - NAV_BAR_HEIGHT)
    setPinned(chipsAt > 0 && y > chipsAt - (overCover ? insets.top + NAV_BAR_HEIGHT + 6 : 0))
  }
  const chips = (
    <FilterChips
      options={[{ id: "__all__", label: t("hub.allCategories", { defaultValue: "All categories" }) }, ...categories.map((c) => ({ id: c, label: c }))]}
      value={category || "__all__"}
      onChange={(id) => setCategory(id === "__all__" ? "" : id)}
      ariaLabel={t("hub.categoryFilterAria", { defaultValue: "Filter by category" })}
    />
  )

  const reviews = useReviews(vendor && isHubMarketplaceSlug(line) ? { kind: "vendor", line, slug: vendorSlug } : null)

  // Same top bar as Food and Mart: back chip on the left, favourite and cart on the right.
  const topBar = (
    <HubTopBar
      backHref={hubLineHomePath(line)}
      trailing={
        <>
          {vendor ? <ShareButton url={storeLink(line, vendorSlug)} title={vendor.name} placement="bar" /> : null}
          {vendorId ? <FavouriteHeart type="vendor" id={vendorId} placement="bar" /> : null}
          {cartMode ? <HubCartHeaderButton lineSlug={line as "food" | "mart"} /> : null}
        </>
      }
    />
  )

  if (loading && !vendor) {
    return (
      <View style={{ flex: 1 }}>
        <StatusBar style="dark" />
        {topBar}
        <ScreenScroll edges={["left", "right"]} contentStyle={STORE_COLUMN}>
          <StoreHeader vendor={null} line={line} summary={null} productCount={0} skeleton />
        </ScreenScroll>
      </View>
    )
  }

  if (notFound && !vendor) {
    return (
      <View style={{ flex: 1 }}>
        <StatusBar style="dark" />
        {topBar}
        <ScreenScroll edges={["left", "right"]}>
          {error && !vendor ? (
            <LoadError onRetry={() => void revalidate()} />
          ) : (
          <EmptyState glyph="store"
            title={t("hub.vendorStoreNotFound", { defaultValue: "Store not found" })}
            body={t("hub.vendorStoreNotFoundBody", {
              defaultValue: "This store is unavailable or the link may be incorrect.",
            })}
          />
          )}
        </ScreenScroll>
      </View>
    )
  }

  const bio = (vendor?.short_bio || "").trim()
  const location = (vendor?.location || "").trim()
  const languages = vendor?.languages ?? []
  const notes = (vendor?.fulfillment_notes || "").trim()
  const pickupLocation = (vendor?.pickup_location || "").trim()
  const pickupHours = (vendor?.pickup_hours || "").trim()
  const minOrder =
    vendor?.min_order_amount != null && vendor.min_order_currency
      ? formatCardPrice(vendor.min_order_amount, vendor.min_order_currency)
      : ""

  const actions = (
    <>
      {vendor ? <ShareButton url={storeLink(line, vendorSlug)} title={vendor.name} placement="bar" /> : null}
      {vendorId ? <FavouriteHeart type="vendor" id={vendorId} placement="bar" /> : null}
      {cartMode ? <HubCartHeaderButton lineSlug={line as "food" | "mart"} /> : null}
    </>
  )

  return (
    <StoreLayout line={line}>
      <View style={styles.page}>
      <StatusBar style="dark" />
      {overCover ? null : topBar}
      <ScreenScroll
        edges={["left", "right"]}
        onScrollY={onScrollY}
        contentStyle={{ ...STORE_COLUMN, ...(cartMode ? styles.contentWithCartBar : null), ...(overCover ? { paddingTop: 0 } : null) }}
      >
        <StoreHeader vendor={vendor} line={line} summary={reviews.summary} productCount={products.length} bleed={overCover ? insets.top : undefined} />

        <AboutCard
          bio={bio}
          facts={[
            { icon: "translate", label: t("experts.profile.speaks", { defaultValue: "Speaks" }), lines: languages.length ? [languages.map((l) => languageName(l, i18n.language)).join(", ")] : [] },
            { icon: "bag", label: t("hub.store.minOrderLabel", { defaultValue: "Minimum order for delivery" }), lines: minOrder ? [minOrder] : [] },
          ]}
          moreLabel={t("hub.store.moreDetails", { defaultValue: "Pickup and store details" })}
          more={[
            { icon: "pin", label: t("marketplace.pickupLocation", { defaultValue: "Pickup location" }), lines: pickupLocation ? [pickupLocation] : [] },
            { icon: "clock", label: t("marketplace.pickupHours", { defaultValue: "Pickup hours" }), lines: pickupHours ? [pickupHours] : [] },
            { icon: "info", label: t("marketplace.fulfillmentNotes", { defaultValue: "Fulfillment notes" }), lines: notes ? [notes] : [] },
          ]}
        />

        {notFound && !vendor ? null : (
          <View onLayout={(e) => { setChipsAt(e.nativeEvent.layout.y) }}>
          {categories.length > 0 ? <View style={styles.chips}>{chips}</View> : null}
          <CatalogProducts
            category={category}
            onCategoryChange={setCategory}
            hideChips
            menu={line === "food"}
            products={products}
            loading={loading}
            showVendor={false}
            onProductPress={(p) => router.push(hubProductDetailPath(line, p.id) as never)}
            cartLineSlug={cartMode ? (line as "food" | "mart") : undefined}
          />
          </View>
        )}
        {vendor ? <ReviewsSection state={reviews} /> : null}
      </ScreenScroll>
      {overCover || pinned ? (
        // Over the cover: a clear bar. Scrolled: a solid bar with the store name, and the category chips stay with it.
        <View style={styles.floating} pointerEvents="box-none">
          {overCover ? (
            <NavBar
              title={solid ? vendor?.name : undefined}
              variant={solid ? "default" : "overlay"}
              hairline={solid && !(pinned && categories.length > 1)}
              onBack={() => goBack(router, hubLineHomePath(line))}
              backLabel={t("common.back", { defaultValue: "Back" })}
              trailing={solid ? actions : <View style={styles.actionsPlate}>{actions}</View>}
            />
          ) : null}
          {pinned && categories.length > 1 ? <View style={styles.pinned}>{chips}</View> : null}
        </View>
      ) : null}
      {cartMode ? <HubCartBar lineSlug={line as "food" | "mart"} vendorId={vendorId} /> : null}
      </View>
    </StoreLayout>
  )
}


const styles = StyleSheet.create({
  page: { flex: 1, ...STORE_COLUMN },
  floating: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 20 },
  actionsPlate: { flexDirection: "row", borderRadius: radius.pill, backgroundColor: colors.surface },
  pinned: { backgroundColor: colors.paper, paddingHorizontal: 24, paddingTop: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  chips: { marginBottom: 12 },
  cover: { height: 128, borderRadius: 20, overflow: "hidden", backgroundColor: colors.paper },
  // A plain 40px icon button in the top bar, the same size as the back chip and the cart button.
  skelFill: { backgroundColor: colors.paper, borderColor: colors.paper },
  skelBar: { height: 14, borderRadius: 7, backgroundColor: colors.paper },
  contentWithCartBar: { paddingBottom: 56 },
})
