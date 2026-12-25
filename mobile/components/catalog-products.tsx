import { SectionHeader } from "@/components/ui/section-header"
import { CatalogGrid } from "@/components/catalog-grid"
import { FilterChips } from "@/components/filter-chips"
import React, { useEffect, useMemo, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { EmptyState } from "@/components/empty-state"
import { ProductCard, ProductCardSkeleton } from "@/components/product-card"
import { catalogCategories, filterCatalogByCategory, sortHubCatalogProducts } from "@/lib/hub-catalog"
import type { HubProduct } from "@/lib/types"
import { colors, radius, type as typeSize } from "@/lib/theme"

const ALL_VALUE = "__all__"

function List({ menu, children }: { menu?: boolean; children: React.ReactNode }) {
  return menu ? <View style={styles.menu}>{children}</View> : <CatalogGrid style={styles.grid}>{children}</CatalogGrid>
}

export function CatalogProducts({
  products,
  loading,
  showVendor = true,
  onProductPress,
  onVendorPress,
  cartLineSlug,
  heading: headingProp,
  category: categoryProp,
  onCategoryChange,
  hideChips,
  hideHeading,
  menu,
  firstStores,
}: {
  products: HubProduct[]
  loading?: boolean
  showVendor?: boolean
  onProductPress?: (product: HubProduct) => void
  onVendorPress?: (product: HubProduct) => void
  /** Food/Mart, any listing: fixed-price cards render Add-to-cart/stepper (each card owns its own cart lookup by `product.vendor_id`) instead of navigating. */
  cartLineSlug?: "food" | "mart"
  /** Overrides the default "Products" heading — e.g. "More from {vendor}" on the product detail screen's recommendations. */
  heading?: string
  /** Controlled category (a parent that shows the chips itself). Leave out to let this list own the filter. */
  category?: string
  onCategoryChange?: (category: string) => void
  /** The parent shows the category chips elsewhere, so this list only shows the heading and products. */
  hideChips?: boolean
  /** The parent renders its own heading row (e.g. with a See all link). */
  hideHeading?: boolean
  /** Stores whose products come first (the shopper's communities). */
  firstStores?: ReadonlySet<string>
  /** Menu rows in one column instead of the card grid. */
  menu?: boolean
}) {
  const { t } = useTranslation("app")
  const [innerCategory, setInnerCategory] = useState("")
  const [shown, setShown] = useState(24)
  const controlled = categoryProp !== undefined && onCategoryChange !== undefined
  const category = controlled ? categoryProp : innerCategory
  const setCategory = controlled ? onCategoryChange : setInnerCategory
  const ordered = useMemo(() => sortHubCatalogProducts(products, firstStores), [products, firstStores])
  const options = useMemo(() => catalogCategories(ordered, category), [ordered, category])
  const visible = useMemo(() => filterCatalogByCategory(ordered, category), [ordered, category])
  useEffect(() => { setShown(24) }, [category])
  const buy = t("hub.buy", { defaultValue: "Buy" })
  const order = t("hub.order", { defaultValue: "Order" })
  const allLabel = t("hub.allCategories", { defaultValue: "All categories" })
  const heading = headingProp || t("hub.marketplaceProductsHeading", { defaultValue: "Products" })
  const filterAria = t("hub.categoryFilterAria", { defaultValue: "Filter by category" })

  /** Design: heading, then a row of category chips ("All" plus each category); the selected chip is filled. */
  const chips = [{ id: ALL_VALUE, label: allLabel }, ...options.map((c) => ({ id: c, label: c }))]
  const toolbar = (
    <View style={[styles.toolbar, hideHeading && hideChips && { marginBottom: 0, gap: 0 }]}>
      {hideHeading ? null : (
        <SectionHeader title={heading ?? ""} style={styles.heading} />
      )}
      {options.length > 0 && !hideChips ? (
        <FilterChips
          options={chips}
          value={category || ALL_VALUE}
          onChange={(id) => setCategory(id === ALL_VALUE ? "" : id)}
          ariaLabel={filterAria}
        />
      ) : loading ? (
        <View style={styles.selectSkeleton} />
      ) : null}
    </View>
  )

  if (loading && products.length === 0) {
    return (
      <View>
        {toolbar}
        <CatalogGrid style={styles.grid}>
          <ProductCardSkeleton />
          <ProductCardSkeleton />
          <ProductCardSkeleton />
          <ProductCardSkeleton />
        </CatalogGrid>
      </View>
    )
  }

  if (products.length === 0) {
    return <EmptyState glyph="box" title={t("hub.noProducts", { defaultValue: "No products available yet." })} />
  }

  return (
    <View>
      {toolbar}
      {visible.length === 0 ? (
        <EmptyState glyph="box"
          title={t("hub.noProductsInCategory", { defaultValue: "No products in this category." })}
          actionLabel={allLabel}
          onAction={() => setCategory("")}
        />
      ) : (
        <List menu={menu}>
          {visible.slice(0, shown).map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              cta={p.pricing_type === "user_input" ? order : buy}
              showVendor={showVendor}
              onPress={onProductPress ? () => onProductPress(p) : undefined}
              onVendorPress={onVendorPress ? () => onVendorPress(p) : undefined}
              cartLineSlug={cartLineSlug}
              row={menu}
            />
          ))}
          {visible.length > shown ? (
            <Pressable onPress={() => setShown((n) => n + 24)} style={styles.more} accessibilityRole="button">
              <Text style={styles.moreText}>{t("hub.showMore", { defaultValue: "Show more" })}</Text>
            </Pressable>
          ) : null}
        </List>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  heading: { marginBottom: 0 },
  toolbar: {
    gap: 12,
    marginBottom: 16,
  },
  selectHit: { maxWidth: 176, minWidth: 132 },
  select: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingLeft: 12,
    paddingRight: 10,
  },
  selectValue: { flex: 1, minWidth: 0, fontSize: typeSize.meta, fontWeight: "500", color: colors.text },
  selectSkeleton: {
    width: 160,
    height: 40,
    borderRadius: radius.row,
    backgroundColor: colors.paper,
  },
  more: { width: "100%", minHeight: 44, alignItems: "center", justifyContent: "center" },
  moreText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.primary },
  menu: { gap: 12 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
})
