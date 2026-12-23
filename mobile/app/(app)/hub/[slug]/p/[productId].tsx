import { Pressable, StyleSheet, Text, View } from "react-native"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { StatusBar } from "expo-status-bar"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { Minus, Plus } from "lucide-react-native"
import { Image } from "expo-image"
import { Button } from "@/components/ui/button"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { VerifiedBadge } from "@/components/verified-badge"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { HubRecommendedProducts } from "@/components/hub-recommended-products"
import { HubCartHeaderButton } from "@/components/hub-cart-header-button"
import { ScreenScroll } from "@/components/screen"
import { useToast } from "@/components/toast-provider"
import { updateHubCartItemQuantity, useHubCart } from "@/lib/hub-cart"
import { useGuardedAdd } from "@/lib/use-guarded-add"
import { HubTopBar } from "@/components/hub-top-bar"
import { ProductGallery, productImages } from "@/components/product-gallery"
import { PriceTag } from "@/components/price-tag"
import { FavouriteHeart } from "@/components/favourite-heart"
import {
  hubCartPath,
  hubLineHomePath,
  hubMarketplaceCheckoutPath,
  hubMarketplaceVendorPath,
  hubProductDetailPath,
  isHubMarketplaceSlug,
} from "@/lib/hub"
import { useState } from "react"
import type { OptionSelection } from "@ciuna/shared"
import { ProductOptionsPicker } from "@/components/product-options"
import { cartLineId, cleanSelection, missingRequired, optionsPrice, productOptions } from "@/lib/product-options"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useHubProduct } from "@/lib/use-hub-product"
import { useHubVendorProducts } from "@/lib/use-hub-vendor"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import {
  formatMoney,
  hubProductEffectivePrice,
  hubProductListPrice,
  hubProductShowListStrike,
} from "@/lib/money"
import type { HubProduct } from "@/lib/types"
import { colors, radius, type as typeSize } from "@/lib/theme"

/**
 * Every product card opens here first — this screen's CTA is where the actual add-to-cart / order
 * action happens, not the catalog grid (the grid's own quick-add button is a shortcut to the same
 * logic, not a replacement for this screen).
 */
export default function HubProductDetailScreen() {
  const { slug, productId } = useLocalSearchParams<{ slug: string; productId: string }>()
  const line = String(slug || "").toLowerCase()
  const marketplace = isHubMarketplaceSlug(line)
  const router = useRouter()
  const { t } = useTranslation("app")
  const { showError } = useToast()
  const { data: product, loading, error, revalidate } = useHubProduct(productId)
  const notFound = !loading && (Boolean(error) || !product)

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)

  // Same top bar as Food and Mart: back chip on the left, favourite and cart on the right.
  const topBar = (
    <HubTopBar
      backHref={hubLineHomePath(line)}
      trailing={
        <>
          {productId ? <FavouriteHeart type="product" id={String(productId)} placement="bar" /> : null}
          {marketplace ? <HubCartHeaderButton lineSlug={line as "food" | "mart"} /> : null}
        </>
      }
    />
  )

  const cartMode = Boolean(product) && product!.pricing_type === "fixed" && Boolean(product!.vendor_id)
  const { cart } = useHubCart(cartMode ? product!.vendor_id : null)
  const groups = productOptions(product)
  const [picked, setPicked] = useState<{ id: string; selection: OptionSelection[] }>({ id: "", selection: [] })
  const [askFor, setAskFor] = useState<string[]>([])
  const selection = picked.id === product?.id ? cleanSelection(groups, picked.selection) : []
  const missing = missingRequired(groups, selection)
  const cartItem = product ? cart?.items.find((i) => cartLineId(i) === cartLineId({ hub_product_id: product.id, option_selection: selection })) || null : null
  const cartQuantity = cartItem?.quantity ?? 0

  // "More from {vendor}" — recommendations are scoped to the same vendor since a cart can only
  // ever hold one vendor's items; suggesting anything else would just be a dead end for the CTA.
  const vendorProducts = useHubVendorProducts(line, marketplace ? product?.vendor?.slug : undefined)
  const moreFromVendor = vendorProducts.filter((p) => p.id !== product?.id)

  const userInput = product?.pricing_type === "user_input"
  const price = product ? optionsPrice(hubProductEffectivePrice(product), groups, selection) : 0
  const list = product ? hubProductListPrice(product) : null
  const strike = product ? hubProductShowListStrike(product) : false
  const currency = product?.fixed_currency || product?.default_input_currency || ""
  const soldOut =
    Boolean(product?.sold_out) || (product?.stock_quantity != null && Number(product.stock_quantity) <= 0)

  const stockQty = product?.stock_quantity != null ? Number(product.stock_quantity) : null
  const stockLine =
    stockQty == null || stockQty <= 0
      ? ""
      : stockQty <= 5
        ? t("hub.stock.onlyLeft", { n: stockQty, defaultValue: "Only {{n}} left" })
        : t("hub.stock.left", { n: stockQty, defaultValue: "{{n}} left" })

  const cues: string[] = []
  if (product?.fulfillment_mode === "delivery" || product?.fulfillment_mode === "pickup") {
    cues.push(t(`marketplace.${product.fulfillment_mode}`, { defaultValue: String(product.fulfillment_mode).replace(/_/g, " ") }))
  }
  if (product?.sla_text) {
    const sla = String(product.sla_text)
    cues.push(/^\d+:\d{2}(:\d{2})?$/.test(sla) ? t("marketplace.usuallyWithin", { defaultValue: "Usually within {{duration}}", duration: sla.replace(/^(\d+):(\d{2}):\d{2}$/, "$1h $2m") }) : sla)
  }

  const guard = useGuardedAdd()
  const handleAddToCart = () => {
    if (!product?.vendor_id) return
    if (missing.length) {
      setAskFor(missing)
      showError(t("marketplace.errors.OPTION_REQUIRED"))
      return
    }
    guard.add({ vendorId: product.vendor_id, serviceLineSlug: line as "food" | "mart", hubProductId: product.id, product, ...(selection.length ? { options: selection } : {}) })
  }

  const order = () => {
    if (!product) return
    if (missing.length) {
      setAskFor(missing)
      showError(t("marketplace.errors.OPTION_REQUIRED"))
      return
    }
    const path = hubMarketplaceCheckoutPath(line, product.id)
    router.push((selection.length ? `${path}?options=${encodeURIComponent(JSON.stringify(selection))}` : path) as never)
  }

  const handleQuantityChange = (quantity: number) => {
    if (!product?.vendor_id || !cartItem) return
    void updateHubCartItemQuantity(product.vendor_id, cartItem.id, quantity).catch((e) => {
      showError(
        e instanceof Error ? e.message : t("hub.cart.updateFailed", { defaultValue: "Couldn't update cart" }),
      )
    })
  }

  if (loading) {
    return (
      <View style={{ flex: 1 }}>
        <StatusBar style="dark" />
        {topBar}
        <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
          <View style={styles.skelImage} />
          <View style={[styles.skelBar, { width: "70%", height: 20, marginTop: 4 }]} />
          <View style={[styles.skelBar, { width: "40%", marginTop: 12 }]} />
          <View style={[styles.skelBar, { width: "100%", marginTop: 16 }]} />
          <View style={[styles.skelBar, { width: "85%" }]} />
        </ScreenScroll>
      </View>
    )
  }

  if (notFound || !product) {
    return (
      <View style={{ flex: 1 }}>
        <StatusBar style="dark" />
        {topBar}
        <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
          {error ? <LoadError onRetry={() => void revalidate()} /> : <EmptyState title={t("hub.productNotFound", { defaultValue: "Product not found." })} />}
        </ScreenScroll>
      </View>
    )
  }

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      {topBar}
      {guard.dialog}
      <ScreenScroll
        edges={["left", "right"]}
        contentStyle={{ ...NARROW_COLUMN, ...styles.contentWithBar }}
      >
        <ProductGallery images={productImages(product)} line={line} />
        <Text style={styles.title}>{product.title}</Text>
        <View style={styles.priceRow}>
          <PriceTag
            size="lg"
            prefix={
              userInput
                ? product.funded_min
                  ? t("hub.payFrom", { defaultValue: "Pay from" })
                  : t("hub.setAmount", { defaultValue: "Set amount" })
                : undefined
            }
            strike={!userInput && strike && list != null ? optionsPrice(list, groups, selection) : null}
            amount={userInput ? (product.funded_min ? product.funded_min : null) : price}
            currency={currency}
          />
          {stockLine ? <Text style={[styles.stock, stockQty != null && stockQty <= 5 && styles.stockLow]}>{stockLine}</Text> : null}
        </View>
        {cues.length > 0 ? (
          <View style={styles.cueRow}>
            {cues.map((c) => (
              <View key={c} style={styles.cueChip}>
                <Text style={styles.cueText}>{c}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {groups.length ? (
          <ProductOptionsPicker
            groups={groups}
            value={selection}
            currency={currency}
            missing={askFor.filter((id) => missing.includes(id))}
            onChange={(next) => setPicked({ id: product.id, selection: next })}
          />
        ) : null}

        {product.vendor ? (
          <ListGroup>
            <ListRow
              title={product.vendor.name}
              subtitle={[
                product.vendor.rating_avg != null && (product.vendor.rating_count ?? 0) > 0 ? `★ ${product.vendor.rating_avg.toFixed(1)} (${product.vendor.rating_count})` : "",
                product.vendor.city || "",
              ].filter(Boolean).join(" · ") || undefined}
              leading={
                product.vendor.photo_url ? (
                  <Image source={{ uri: product.vendor.photo_url }} style={styles.vendorPhoto} contentFit="cover" />
                ) : (
                  <View style={[styles.vendorPhoto, styles.vendorFallback]}>
                    <Text style={styles.vendorInitial}>{(product.vendor.name.trim().charAt(0) || "?").toUpperCase()}</Text>
                  </View>
                )
              }
              trailing={product.vendor.is_verified ? <VerifiedBadge size={16} /> : undefined}
              chevron={Boolean(marketplace && product.vendor.slug)}
              onPress={marketplace && product.vendor.slug ? () => router.push(hubMarketplaceVendorPath(line, product.vendor!.slug) as never) : undefined}
            />
          </ListGroup>
        ) : null}

        {product.long_description || product.short_description ? (
          <>
            <Text style={styles.sectionHead}>{t("hub.about", { defaultValue: "About" })}</Text>
            <Text style={styles.desc}>{product.long_description || product.short_description}</Text>
          </>
        ) : null}

        <HubRecommendedProducts
          products={moreFromVendor}
          heading={t("hub.cart.moreFromVendor", { defaultValue: "More from {{vendor}}", vendor: product.vendor?.name || "" })}
          onProductPress={(p) => router.push(hubProductDetailPath(line, p.id) as never)}
          cartLineSlug={cartMode ? (line as "food" | "mart") : undefined}
        />
      </ScreenScroll>

      {/* One action, always in the same place: Add to cart, a stepper with View cart once it is in, or Order for pay-any-amount items. */}
      <StickyActionBar>
        {userInput || !cartMode ? (
          <Button size="lg" label={t("hub.order", { defaultValue: "Order" })} disabled={soldOut} onPress={order} />
        ) : cartQuantity > 0 ? (
          <View style={styles.actionRow}>
            <View style={styles.stepper}>
              <Pressable onPress={() => handleQuantityChange(cartQuantity - 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("hub.cart.decrease", { defaultValue: "Decrease quantity" })} style={styles.stepperBtn}>
                <Minus size={18} color={colors.primary} strokeWidth={2.4} />
              </Pressable>
              <Text style={styles.stepperValue}>{cartQuantity}</Text>
              <Pressable onPress={() => handleQuantityChange(cartQuantity + 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("hub.cart.increase", { defaultValue: "Increase quantity" })} style={styles.stepperBtn}>
                <Plus size={18} color={colors.primary} strokeWidth={2.4} />
              </Pressable>
            </View>
            <View style={styles.viewCart}>
              <Button size="lg" label={t("hub.cart.viewCart", { defaultValue: "View cart" })} onPress={() => router.push(hubCartPath(line) as never)} />
            </View>
          </View>
        ) : (
          <Button
            size="lg"
            label={soldOut ? t("hub.soldOut", { defaultValue: "Sold out" }) : t("hub.cart.addToCartPrice", { price: formatMoney(price, currency), defaultValue: "Add to cart · {{price}}" })}
            disabled={soldOut}
            onPress={() => handleAddToCart()}
          />
        )}
      </StickyActionBar>
    </View>
  )
}


const styles = StyleSheet.create({
  // A plain 40px icon button in the top bar, the same size as the back chip and the cart button.
  skelImage: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.card, backgroundColor: colors.paper, marginBottom: 12 },
  skelBar: { height: 14, borderRadius: 7, backgroundColor: colors.paper, marginBottom: 8 },
  stock: { marginTop: 4, fontSize: typeSize.meta, fontWeight: "600", color: colors.muted },
  stockLow: { color: colors.warningText },
  // Clears the sticky action bar.
  contentWithBar: { paddingBottom: 112 },
  title: { fontSize: typeSize.headline, fontWeight: "600", color: colors.text },
  cueRow: { marginTop: 4, marginBottom: 16, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  cueChip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.surface },
  cueText: { fontSize: typeSize.caption, fontWeight: "600", color: colors.text },
  vendorPhoto: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.paper },
  vendorFallback: { alignItems: "center", justifyContent: "center" },
  vendorInitial: { fontSize: typeSize.body, fontWeight: "700", color: colors.muted },
  sectionHead: { marginTop: 24, marginBottom: 8, fontSize: typeSize.headline, fontWeight: "600", color: colors.text },
  desc: { fontSize: typeSize.body, lineHeight: 22, color: colors.text },
  priceRow: { marginTop: 12, marginBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  viewCart: { flex: 1 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 52, borderRadius: radius.card, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.heroBody, paddingHorizontal: 6 },
  stepperBtn: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  stepperValue: { minWidth: 20, textAlign: "center", fontSize: typeSize.headline, fontWeight: "700", color: colors.primary },
})
