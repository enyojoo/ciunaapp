import { Media } from "@/components/ui/media"
import { useEffect, useState } from "react"
import { Highlighted } from "@/components/highlight"
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native"
import { Image } from "expo-image"
import { Icon } from "@/components/ui/icon"
import { formatCardPrice } from "@/lib/money"
import { Avatar } from "@/components/avatar"
import { VerifiedBadge } from "@/components/verified-badge"
import { PriceTag } from "@/components/price-tag"
import { useTranslation } from "react-i18next"
import {
  hubProductEffectivePrice,
  hubProductListPrice,
  hubProductShowListStrike,
} from "@/lib/money"
import type { HubProduct } from "@/lib/types"
import { useGridCellWidth } from "@/components/catalog-grid"
import { catalogCardWidth, useCatalogGridColumns } from "@/lib/responsive-layout"
import { colors, radius, shadow, shadowNone, type as typeSize } from "@/lib/theme"
import { updateHubCartItemQuantity, useHubCart } from "@/lib/hub-cart"
import { useGuardedAdd } from "@/lib/use-guarded-add"
import { productOptions } from "@/lib/product-options"
import { useToast } from "@/components/toast-provider"
import { FavouriteHeart } from "@/components/favourite-heart"
import { prefetchRoute } from "@/lib/prefetch-route"
import { hubProductDetailPath } from "@/lib/hub"

export function ProductCard({
  product,
  cta,
  onPress,
  onVendorPress,
  showVendor = true,
  showCategory = false,
  cartLineSlug,
  style,
  row = false,
}: {
  product: HubProduct
  cta: string
  /** Tapping the card (image/title/anywhere outside the CTA) always opens the product detail screen — never a direct checkout shortcut. */
  onPress?: () => void
  onVendorPress?: () => void
  showVendor?: boolean
  showCategory?: boolean
  /**
   * Cart mode (Food/Mart, any listing — vendor storefront or the mixed catalog): when set, this
   * card owns its own cart lookup for `product.vendor_id` and the CTA becomes a quick Add-to-cart/
   * stepper shortcut. Fixed-price products only — `user_input` products' CTA also just opens the
   * detail screen (`onPress`), since the real "Order" action lives there.
   */
  cartLineSlug?: "food" | "mart"
  /** Overrides the default `48.5%` grid-cell width — e.g. a fixed pixel width in a horizontal rail. */
  style?: StyleProp<ViewStyle>
  /** A menu row (Food storefront): name, two lines of description and price, with the picture at the right. */
  row?: boolean
}) {
  const { t } = useTranslation("app")
  const { showError } = useToast()
  const columns = useCatalogGridColumns()
  const cell = useGridCellWidth()
  const price = hubProductEffectivePrice(product)
  const list = hubProductListPrice(product)
  const strike = hubProductShowListStrike(product)
  const currency = product.fixed_currency || product.default_input_currency || ""
  const vendor = product.vendor
  const category = (product.category || "").trim() || "Other"
  const userInput = product.pricing_type === "user_input"
  const min = product.funded_min
  const hasMin = typeof min === "number" && Number.isFinite(min)
  const cartMode = Boolean(cartLineSlug) && !userInput && Boolean(product.vendor_id)
  const soldOut = Boolean(product.sold_out) || (product.stock_quantity != null && Number(product.stock_quantity) <= 0)
  const detailHref = hubProductDetailPath(product.service_line_slug === "mart" ? "mart" : "food", product.id)
  const warmDetail = () => prefetchRoute(detailHref)

  const { cart } = useHubCart(cartMode ? product.vendor_id : null)
  const cartItem = cart?.items.find((i) => i.hub_product_id === product.id) || null
  const hasOptions = productOptions(product).length > 0
  // With options there can be several lines of one product: the card shows the total, and changes happen on the product page.
  const cartQuantity = hasOptions ? (cart?.items.reduce((n, i) => (i.hub_product_id === product.id ? n + i.quantity : n), 0) ?? 0) : (cartItem?.quantity ?? 0)

  // One size everywhere (design card Cards): a 32px button 8px in from the corner. In the cart it shows "+N"; a tap
  // opens the stepper, which folds away again when left alone.
  const fabBox = { minWidth: 32, height: 32, borderRadius: 16, right: 8, bottom: 8 }
  const stepBox = { width: 30, height: 32 }
  const ic = 16
  const [stepping, setStepping] = useState(false)
  useEffect(() => {
    if (!stepping) return
    const id = setTimeout(() => setStepping(false), 4000)
    return () => clearTimeout(id)
  }, [stepping, cartQuantity])

  const guard = useGuardedAdd()
  const handleAddToCart = () => {
    if (!product.vendor_id || !cartLineSlug) return
    guard.add({ vendorId: product.vendor_id, serviceLineSlug: cartLineSlug, hubProductId: product.id, product })
  }

  const handleQuantityChange = (quantity: number) => {
    if (!product.vendor_id || !cartItem) return
    void updateHubCartItemQuantity(product.vendor_id, cartItem.id, quantity).catch((e) => {
      showError(e instanceof Error ? e.message : t("hub.cart.updateFailed", { defaultValue: "Couldn't update cart" }))
    })
  }

  const media = (
    <View style={styles.imageWrap}>
      {product.image_url ? (
        <Image source={{ uri: product.image_url }} style={[styles.image, soldOut && styles.imageSold]} contentFit="contain" cachePolicy="memory-disk" />
      ) : (
        <Media fallback={cartLineSlug === "food" ? "food" : "mart"} style={{ height: "100%" }} accessibilityLabel={t("hub.noImage", { defaultValue: "No image" })} />
      )}
      {soldOut ? <View style={styles.soldShade} pointerEvents="none" /> : null}
      {strike && !soldOut ? (
        <View style={styles.saleBadge}>
          <Text style={styles.saleBadgeText}>{t("hub.sale", { defaultValue: "Sale" })}</Text>
        </View>
      ) : null}
      {showCategory ? (
        <View style={styles.catBadge}>
          <Text style={styles.catBadgeText}>
            {category}
          </Text>
        </View>
      ) : null}
    </View>
  )

  const lowStock = !soldOut && product.stock_quantity != null && Number(product.stock_quantity) > 0 && Number(product.stock_quantity) <= 5

  const titleBlock = (
    <>
      {/* Fixed slots: the name is one line with an ellipsis, then the cue line, so every card has the same height. */}
      <Highlighted style={styles.title} text={product.title} />
      <Text style={[styles.fulfillmentCue, lowStock && styles.lowStock]}>
        {lowStock
          ? t("hub.stock.onlyLeft", { n: Number(product.stock_quantity), defaultValue: "Only {{n}} left" })
          : product.fulfillment_mode === "delivery" || product.fulfillment_mode === "pickup"
          ? t(`marketplace.${product.fulfillment_mode}`, {
              defaultValue: String(product.fulfillment_mode).replace(/_/g, " "),
            })
          : " "}
      </Text>
    </>
  )

  const vendorBlock =
    showVendor && vendor?.name ? (
      onVendorPress ? (
        <Pressable
          onPress={onVendorPress}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={vendor.name}
          style={styles.vendorHit}
        >
          <VendorChip vendor={vendor} />
        </Pressable>
      ) : (
        <View style={styles.vendorHit}>
          <VendorChip vendor={vendor} />
        </View>
      )
    ) : null

  const priceRow = userInput ? (
    <PriceTag
      size="sm"
      prefix={hasMin ? t("hub.payFrom", { defaultValue: "Pay from" }) : t("hub.setAmount", { defaultValue: "Set amount" })}
      amount={hasMin ? min : null}
      currency={currency}
    />
  ) : (
    <PriceTag
      size="sm"
      prefix={t("hub.sellPrice", { defaultValue: "Sell price" })}
      strike={strike && list != null ? list : null}
      amount={price}
      currency={currency}
    />
  )

  // MobileCatalog product card: round fab on the picture (+N once in the cart), then price first, name, store as plain text.
  const fab =
    cartMode && !soldOut && hasOptions ? (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t("options.choose")} style={[styles.fab, fabBox, cartQuantity > 0 && styles.fabOn]}>
        {cartQuantity > 0 ? <Text style={styles.fabQty}>{cartQuantity}</Text> : <Icon name="plus" size={ic} color={colors.text} strokeWidth={2.4} />}
      </Pressable>
    ) : cartMode && !soldOut ? (
      cartQuantity > 0 && !stepping ? (
        <Pressable onPress={() => setStepping(true)} accessibilityRole="button" accessibilityLabel={t("hub.cart.increase", { defaultValue: "Increase quantity" })} style={[styles.fab, styles.fabOn, fabBox]} hitSlop={6}>
          <Text style={styles.fabQty}>{`+${cartQuantity}`}</Text>
        </Pressable>
      ) : cartQuantity > 0 ? (
        // In the cart: a small stepper right on the picture, so it can be changed or removed without opening the product.
        <View style={[styles.fab, styles.fabOn, styles.fabStepper, fabBox, styles.fabPad]}>
          <Pressable
            onPress={() => handleQuantityChange(cartQuantity - 1)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t("hub.cart.decrease", { defaultValue: "Decrease quantity" })}
            style={[styles.fabStep, stepBox]}
          >
            <Icon name="minus" size={ic} color={colors.onPrimary} strokeWidth={2.6} />
          </Pressable>
          <Text style={styles.fabQty}>{cartQuantity}</Text>
          <Pressable
            onPress={() => handleQuantityChange(cartQuantity + 1)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t("hub.cart.increase", { defaultValue: "Increase quantity" })}
            style={[styles.fabStep, stepBox]}
          >
            <Icon name="plus" size={ic} color={colors.onPrimary} strokeWidth={2.6} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => handleAddToCart()}
          accessibilityRole="button"
          accessibilityLabel={t("hub.cart.addToCart", { defaultValue: "Add to cart" })}
          style={[styles.fab, fabBox]}
        >
          <Icon name="plus" size={ic} color={colors.text} strokeWidth={2.4} />
        </Pressable>
      )
    ) : userInput && !soldOut ? (
      // Pay-any-amount items can't be added in one tap: the plus opens the page where the amount is set.
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t("hub.setAmount", { defaultValue: "Set amount" })} style={[styles.fab, fabBox]}>
        <Icon name="plus" size={ic} color={colors.text} strokeWidth={2.4} />
      </Pressable>
    ) : null

  const priceText = userInput
    ? hasMin
      ? `${t("hub.payFrom", { defaultValue: "Pay from" })} ${formatCardPrice(min as number, currency)}`
      : t("hub.setAmount", { defaultValue: "Set amount" })
    : formatCardPrice(price, currency)

  if (row) {
    const about = (product.short_description || product.long_description || "").trim()
    return (
      <View style={[styles.menuRow, style]}>
        <Pressable onPress={onPress} onHoverIn={warmDetail} onPressIn={warmDetail} accessibilityRole="button" accessibilityLabel={product.title} style={styles.menuText}>
          <Highlighted style={styles.menuTitle} text={product.title} />
          {about ? <Text style={styles.menuAbout} numberOfLines={2}>{about}</Text> : null}
          <View style={styles.priceLine}>
            <Text style={styles.priceNow}>{priceText}</Text>
            {strike && list != null && !userInput ? <Text style={styles.priceWas}>{formatCardPrice(list, currency)}</Text> : null}
          </View>
          {soldOut ? <Text style={styles.soldTagText}>{t("hub.soldOut", { defaultValue: "Sold out" })}</Text> : null}
          {lowStock ? <Text style={styles.lowStock}>{t("hub.stock.onlyLeft", { n: Number(product.stock_quantity), defaultValue: "Only {{n}} left" })}</Text> : null}
        </Pressable>
        <View style={styles.menuThumb}>
          <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={product.title} style={styles.menuPhoto}>
            {product.image_url ? (
              <Image source={{ uri: product.image_url }} style={[styles.image, soldOut && styles.imageSold]} contentFit="cover" cachePolicy="memory-disk" />
            ) : (
              <Media fallback="food" style={{ height: "100%" }} accessibilityLabel={t("hub.noImage", { defaultValue: "No image" })} />
            )}
          </Pressable>
          {fab}
        </View>
        {guard.dialog}
      </View>
    )
  }

  return (
    <View style={[styles.hit, { width: cell ?? catalogCardWidth(columns) }, style]}>
      <View style={styles.mediaBox}>
        <Pressable onPress={onPress} onHoverIn={warmDetail} onPressIn={warmDetail} accessibilityRole="button" accessibilityLabel={product.title}>
          {media}
        </Pressable>
        {fab}
        {soldOut ? (
          <View style={styles.soldTag}>
            <Text style={styles.soldTagText}>{t("hub.soldOut", { defaultValue: "Sold out" })}</Text>
          </View>
        ) : null}
      </View>
      <Pressable onPress={onPress} onHoverIn={warmDetail} onPressIn={warmDetail} accessibilityRole="button" accessibilityLabel={product.title} style={styles.info}>
        <View style={styles.priceLine}>
          <Text style={styles.priceNow}>{priceText}</Text>
          {strike && list != null && !userInput ? <Text style={styles.priceWas}>{formatCardPrice(list, currency)}</Text> : null}
        </View>
        <Highlighted style={styles.title} text={product.title} />
        {showVendor && vendor?.name ? (
          <View style={styles.vendorSlot}>
            <VendorChip vendor={vendor} />
          </View>
        ) : null}
        {lowStock ? <Text style={styles.lowStock}>{t("hub.stock.onlyLeft", { n: Number(product.stock_quantity), defaultValue: "Only {{n}} left" })}</Text> : null}
      </Pressable>
      {guard.dialog}
    </View>
  )
}

/** Exported so the product detail screen can show the same vendor treatment (photo, name, verified check) as the catalog card, instead of a plain name. */
/** The store name, with its rating and city when `detail` is set (product page). */
export function VendorChip({ vendor, detail }: { vendor: NonNullable<HubProduct["vendor"]>; detail?: boolean }) {
  const { t } = useTranslation("app")
  const rated = detail && vendor.rating_avg != null && (vendor.rating_count ?? 0) > 0
  const extra = detail
    ? [rated ? `★ ${vendor.rating_avg!.toFixed(1)} (${vendor.rating_count})` : "", vendor.city || ""].filter(Boolean).join(" · ")
    : ""
  return (
    <View style={styles.vendorRow}>
      <Avatar name={vendor.name} uri={vendor.photo_url} size={20} square />
      <Text style={styles.vendorName}>
        {vendor.name}
      </Text>
      {vendor.is_verified ? <VerifiedBadge size={12} /> : null}
      {extra ? (
        <Text style={styles.vendorExtra} accessibilityLabel={rated ? t("reviews.count", { count: vendor.rating_count, defaultValue: "{{count}} reviews" }) : undefined}>
          {extra}
        </Text>
      ) : null}
    </View>
  )
}

export function ProductCardSkeleton() {
  const columns = useCatalogGridColumns()
  const cell = useGridCellWidth()
  return (
    <View style={[styles.hit, { width: cell ?? catalogCardWidth(columns) }]}>
      <View style={[styles.card, styles.skeleton]}>
        <View style={styles.imageFallback} />
        <View style={styles.body}>
          <View style={styles.skelTitle} />
          <View style={styles.skelMeta} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  menuRow: { width: "100%", flexDirection: "row", gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  menuText: { flex: 1, minWidth: 0, gap: 4 },
  menuTitle: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  menuAbout: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  menuThumb: { width: 104, height: 104 },
  menuPhoto: { width: "100%", height: "100%", borderRadius: radius.row, overflow: "hidden", backgroundColor: colors.fill },
  hit: { width: "48.5%", borderRadius: radius.card, backgroundColor: colors.surface, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow({ opacity: 0.08, radius: 10, offsetY: 3, elevation: 2 }) },
  card: {
    overflow: "hidden",
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    ...shadow({ opacity: 0.08, radius: 10, offsetY: 4, elevation: 2 }),
  },
  skeleton: { borderColor: colors.border, ...shadowNone },
  imageWrap: { width: "100%", aspectRatio: 4 / 3, backgroundColor: colors.fill },
  mediaBox: { position: "relative" },
  fab: { position: "absolute", right: 8, bottom: 8, minWidth: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", paddingHorizontal: 7, ...shadow({ opacity: 0.16, radius: 6, offsetY: 2, elevation: 3 }) },
  fabOn: { backgroundColor: colors.primary, paddingHorizontal: 10 },
  fabPad: { paddingHorizontal: 2 },
  fabStepper: { flexDirection: "row", gap: 2, paddingHorizontal: 2 },
  fabStep: { width: 30, height: 32, alignItems: "center", justifyContent: "center" },
  fabQty: { fontSize: typeSize.meta, fontWeight: "700", color: colors.onPrimary, fontVariant: ["tabular-nums"] },
  soldTag: { position: "absolute", left: 8, bottom: 8, borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: 8, paddingVertical: 3 },
  soldTagText: { fontSize: typeSize.caption, fontWeight: "700", color: colors.text },
  info: { flex: 1, gap: 2, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  priceLine: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  priceNow: { fontSize: typeSize.body, lineHeight: 22, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  priceWas: { fontSize: typeSize.meta, color: colors.muted, textDecorationLine: "line-through" },
  vendorMeta: { fontSize: typeSize.meta, lineHeight: 17, color: colors.muted },
  image: { width: "100%", height: "100%" },
  imageFallback: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  imageSold: { opacity: 0.45 },
  soldShade: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(17,24,39,0.08)" },
  saleBadge: {
    position: "absolute",
    left: 8,
    top: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  saleBadgeText: { fontSize: typeSize.caption, fontWeight: "700", color: colors.onPrimary },
  catBadge: {
    position: "absolute",
    left: 8,
    bottom: 8,
    maxWidth: "78%",
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  catBadgeText: { fontSize: typeSize.caption, fontWeight: "600", color: colors.neutralText },
  body: { paddingHorizontal: 10, paddingTop: 0, paddingBottom: 10 },
  bodyTop: { paddingHorizontal: 10, paddingTop: 8 },
  title: { fontSize: typeSize.meta, fontWeight: "600", lineHeight: 17, minHeight: 17, color: colors.text },
  vendorSlot: { minHeight: 22, justifyContent: "center", marginTop: "auto", paddingTop: 6 },
  lowStock: { fontSize: typeSize.caption, color: colors.warningText, fontWeight: "600" },
  fulfillmentCue: {
    marginTop: 2,
    minHeight: 16,
    fontSize: typeSize.caption,
    fontWeight: "600",
    color: colors.muted,
    textTransform: "capitalize",
  },
  vendorHit: { marginTop: 6, alignSelf: "flex-start", maxWidth: "100%" },
  vendorRow: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%" },
  vendorExtra: { flexShrink: 1, fontSize: typeSize.caption, color: colors.muted },
  vendorName: { flexShrink: 1, fontSize: typeSize.caption, fontWeight: "500", color: colors.text },
  priceBlock: { marginTop: 4, gap: 8, minHeight: 40, justifyContent: "flex-end" },
  cta: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  ctaDisabled: { opacity: 0.5 },
  quickAdd: { alignSelf: "flex-end", width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  ctaText: { fontSize: typeSize.caption, fontWeight: "600", color: colors.onPrimary },
  ctaWithIcon: { flexDirection: "row", alignItems: "center", gap: 5 },
  stepper: {
    alignSelf: "flex-end",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.heroBody,
    paddingHorizontal: 6,
  },
  stepperBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  stepperValue: { flex: 1, textAlign: "center", fontSize: typeSize.meta, fontWeight: "700", color: colors.primary },
  skelTitle: { height: 14, width: "80%", borderRadius: 4, backgroundColor: colors.paper },
  skelMeta: { marginTop: 8, height: 10, width: "50%", borderRadius: 4, backgroundColor: colors.paper },
})
