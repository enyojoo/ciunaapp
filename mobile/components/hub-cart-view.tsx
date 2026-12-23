import { useEffect, useMemo } from "react"
import { shortDay } from "@/lib/store-hours"
import { Image, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native"
import * as Crypto from "expo-crypto"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import {
  prefetchCheckoutQuote,
  warmCartCheckout,
} from "@ciuna/shared/marketplace/checkout-warm"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { AppText } from "@/components/ui/app-text"
import { Button } from "@/components/ui/button"
import { DesignIcon } from "@/components/ui/icon"
import { IconButton } from "@/components/ui/icon-button"
import { useToast } from "@/components/toast-provider"
import { prefetchYooKassaWidgetScript } from "@/components/yookassa-checkout-widget"
import { fetchWithAuth } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { hubCartCheckoutPath, hubLineHomePath, hubMarketplaceVendorPath } from "@/lib/hub"
import { addToHubCart, refreshHubCartByLine, removeHubCartItem, updateHubCartItemQuantity, useHubCartByLine } from "@/lib/hub-cart"
import { formatMoney } from "@/lib/money"
import { cartLineId, cartUnitPrice, optionsLabel } from "@/lib/product-options"
import { SwipeRow } from "@/components/ui/swipe-row"
import { colors, radius } from "@/lib/theme"
import { Skeleton } from "@/components/ui"

/** The cart: a sheet over the store on phones (`/hub/<line>/cart`), and a panel beside the store on desktop web. */
export function HubCartView({ line, panel = false }: { line: "food" | "mart"; panel?: boolean }) {
  const router = useRouter()
  const { t, i18n } = useTranslation("app")
  const { showError } = useToast()
  const { profile } = useAuth()
  const { cart, loading, error: cartError } = useHubCartByLine(line)
  const { showToast } = useToast()

  const fingerprint = useMemo(() => {
    if (!cart) return ""
    return cart.items
      .map((i) => `${cartLineId(i)}:${i.quantity}`)
      .sort()
      .join("|")
  }, [cart])

  const items = cart?.items || []
  const availableItems = items.filter((i) => !i.unavailable && i.product)
  const storeClosed = Boolean(cart?.vendor?.hours_configured) && cart?.vendor?.is_open === false
  const opensAt = cart?.vendor?.opens_at ?? null
  const storePaused = cart?.vendor?.is_paused === true
  const minAmount = cart?.vendor?.min_order_amount ?? null
  const minCurrency = cart?.vendor?.min_order_currency ?? null
  const unavailableItems = items.filter((i) => i.unavailable || !i.product)
  const currency = availableItems[0]?.product?.fixed_currency || ""
  const subtotal = availableItems.reduce((sum, i) => sum + cartUnitPrice(i) * i.quantity, 0)

  // Informational only: pickup has no minimum, so checkout stays available; delivery is checked at checkout.
  const belowMin = minAmount != null && minCurrency === currency && subtotal < minAmount
  const shortBy = belowMin && minAmount != null ? minAmount - subtotal : 0

  useEffect(() => {
    prefetchYooKassaWidgetScript()
  }, [])

  useEffect(() => {
    if (!cart?.id || !fingerprint || availableItems.length === 0) return
    void prefetchCheckoutQuote({
      cartId: cart.id,
      fingerprint,
      fetcher: fetchWithAuth,
    })
  }, [cart?.id, fingerprint, availableItems.length])

  const onQuantityChange = (itemId: string, quantity: number) => {
    if (!cart) return
    void updateHubCartItemQuantity(cart.vendor_id, itemId, quantity).catch((e) => {
      showError(e instanceof Error ? e.message : t("errors.generic", { defaultValue: "Something went wrong." }))
    })
  }

  const onRemove = (itemId: string) => {
    if (!cart) return
    const gone = cart.items.find((i) => i.id === itemId)
    void removeHubCartItem(cart.vendor_id, itemId)
      .then(() => {
        if (!gone?.product) return
        // The remove is never silent: an Undo puts the same product and quantity back.
        showToast(t("hub.cart.removedItem", { defaultValue: "Removed from cart" }), "info", 5000, {
          label: t("hub.cart.undo", { defaultValue: "Undo" }),
          onPress: () => {
            void addToHubCart({ vendorId: cart.vendor_id, serviceLineSlug: line, hubProductId: gone.hub_product_id, quantity: gone.quantity, product: gone.product, options: gone.option_selection }).catch(() => undefined)
          },
        })
      })
      .catch((e) => {
        showError(e instanceof Error ? e.message : t("errors.generic", { defaultValue: "Something went wrong." }))
      })
  }

  const goCheckout = () => {
    if (!cart?.id || availableItems.length === 0 || unavailableItems.length > 0 || storeClosed) return
    const contactName =
      [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
      profile?.email?.split("@")[0] ||
      ""
    void warmCartCheckout({
      cartId: cart.id,
      fingerprint,
      fetcher: fetchWithAuth,
      uuid: Crypto.randomUUID,
      gatewayMode: Platform.OS === "web" ? "embedded" : "native",
      contactName,
      contactPhone: profile?.phone || "",
    })
    router.push(hubCartCheckoutPath(line) as never)
  }

  // Opened as its own screen on a wide window, the cart keeps a readable column.
  const sheetStyle = [styles.sheet, !panel && styles.sheetColumn]
  const close = () => (router.canGoBack() ? router.back() : router.replace(hubLineHomePath(line) as never))
  const sheetHead = (
    <View style={styles.head}>
      <View style={styles.headText}>
        <AppText variant="headline" numberOfLines={1}>
          {t("hub.cart.title", { defaultValue: "Cart" })}
        </AppText>
        {cart?.vendor?.name ? (
          <AppText variant="meta" tone="muted" numberOfLines={1}>
            {cart.vendor.name}
          </AppText>
        ) : null}
      </View>
      {panel ? null : (
        <IconButton label={t("common.close", { defaultValue: "Close" })} onPress={close} size={36}>
          <DesignIcon name="x" size={18} color={colors.text} />
        </IconButton>
      )}
    </View>
  )

  if (loading && !cart) {
    return (
      <View style={sheetStyle}>
        {sheetHead}
        <View style={styles.pad}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="100%" height={72} rounded={radius.card} />
          ))}
        </View>
      </View>
    )
  }

  if (!cart && cartError) {
    return (
      <View style={sheetStyle}>
        {sheetHead}
        <LoadError onRetry={() => void refreshHubCartByLine(line)} />
      </View>
    )
  }

  if (!cart || items.length === 0) {
    return (
      <View style={sheetStyle}>
        {sheetHead}
        <EmptyState
          icon={<DesignIcon name="bag" size={26} color={colors.primaryText} />}
          title={t("hub.cart.empty", { defaultValue: "Your cart is empty." })}
          body={t("hub.cart.emptyBody", { defaultValue: "Add something from a store to start your order." })}
          actionLabel={panel ? undefined : line === "mart" ? t("hub.cart.browseMart", { defaultValue: "Browse Mart" }) : t("hub.cart.browseFood", { defaultValue: "Browse Food" })}
          onAction={panel ? undefined : () => router.replace(hubLineHomePath(line) as never)}
        />
      </View>
    )
  }

  const blocked = availableItems.length === 0 || unavailableItems.length > 0 || storeClosed
  const note = storeClosed
    ? (storePaused ? t("hub.cart.storePausedNote", { defaultValue: "This store is taking a break, so checkout is unavailable for now." }) : t("hub.cart.storeClosedNote", { defaultValue: "This store is closed, so checkout is unavailable until it opens." })) +
      (opensAt ? " " + t("marketplace.storeOpensAt", { day: shortDay(opensAt.day, i18n.language), time: opensAt.time, defaultValue: "It opens {{day}} {{time}}." }) : "") +
      " " + t("hub.cart.keepCart", { defaultValue: "You can keep your cart." })
    : null

  return (
    <View style={sheetStyle}>
      {sheetHead}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false} contentInsetAdjustmentBehavior="automatic">
        {unavailableItems.length > 0 ? (
          <View style={styles.notice}>
            <AppText variant="meta" style={styles.noticeText}>
              {t("hub.cart.unavailableNamed", { name: unavailableItems.map((i) => i.product?.title).filter(Boolean).join(", ") || t("hub.cart.anItem", { defaultValue: "An item" }), defaultValue: "{{name}} is no longer available. Remove it to check out." })}
            </AppText>
          </View>
        ) : null}
        {unavailableItems.map((item) => (
          <View key={item.id} style={[styles.line, styles.lineOff]}>
            <View style={styles.lineBody}>
              <AppText variant="bodyStrong" tone="muted" numberOfLines={2} style={styles.strike}>
                {item.product?.title || ""}
              </AppText>
              <AppText variant="meta" tone="muted">{t("hub.cart.unavailable", { defaultValue: "No longer available" })}</AppText>
            </View>
            <Button size="sm" variant="secondary" fullWidth={false} label={t("hub.cart.removeShort", { defaultValue: "Remove" })} onPress={() => onRemove(item.id)} />
          </View>
        ))}
        {availableItems.map((item) => {
          const product = item.product!
          const unitPrice = cartUnitPrice(item)
          return (
            <SwipeRow key={item.id} rounded={radius.card} actions={[{ label: t("hub.cart.removeShort", { defaultValue: "Remove" }), icon: "trash", onPress: () => onRemove(item.id) }]}>
              <View style={styles.line}>
                {/* The desktop panel is narrow: the name and price need the room more than the picture does. */}
                {panel ? null : <View style={styles.thumb}>{product.image_url ? <Image source={{ uri: product.image_url }} style={styles.thumbImg} resizeMode="cover" /> : null}</View>}
                <View style={styles.lineBody}>
                  <AppText variant="bodyStrong" numberOfLines={2}>{product.title}</AppText>
                  {item.options?.length ? <AppText variant="meta" tone="muted" numberOfLines={2}>{optionsLabel(item.options)}</AppText> : null}
                  <AppText variant="meta" tone="muted" numeric>{formatMoney(unitPrice, product.fixed_currency)}</AppText>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() => (item.quantity <= 1 ? onRemove(item.id) : onQuantityChange(item.id, item.quantity - 1))}
                      hitSlop={6}
                      style={styles.stepBtn}
                      accessibilityRole="button"
                      accessibilityLabel={item.quantity <= 1 ? t("hub.cart.remove", { defaultValue: "Remove item" }) : t("hub.cart.decrease", { defaultValue: "Decrease quantity" })}
                    >
                      <DesignIcon name={item.quantity <= 1 ? "x" : "minus"} size={14} color={colors.text} />
                    </Pressable>
                    <AppText variant="bodyStrong" numeric style={styles.stepValue}>{item.quantity}</AppText>
                    <Pressable onPress={() => onQuantityChange(item.id, item.quantity + 1)} hitSlop={6} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel={t("hub.cart.increase", { defaultValue: "Increase quantity" })}>
                      <DesignIcon name="plus" size={14} color={colors.text} />
                    </Pressable>
                  </View>
                </View>
                <AppText variant="bodyStrong" numeric numberOfLines={1} style={{ flexShrink: 0 }}>{formatMoney(unitPrice * item.quantity, product.fixed_currency)}</AppText>
              </View>
            </SwipeRow>
          )
        })}

        {/* Subtotal only: pickup or a delivery request is chosen at checkout, so no total here ever changes. */}
        <View style={styles.subtotal}>
          <AppText variant="body" tone="muted">{t("hub.cart.subtotal", { defaultValue: "Subtotal" })}</AppText>
          <AppText variant="headline" numeric numberOfLines={1} style={{ flexShrink: 0 }}>{formatMoney(subtotal, currency)}</AppText>
        </View>
        <AppText variant="meta" tone="muted" style={styles.center}>
          {t("hub.cart.chosenAtCheckout", { defaultValue: "Pickup or a delivery request is chosen at checkout." })}
        </AppText>
        {belowMin ? (
          <AppText variant="meta" tone="muted" style={styles.center}>
            {t("hub.cart.minOrderMore", { more: formatMoney(shortBy, currency), min: formatMoney(minAmount as number, currency), defaultValue: "Add {{more}} more for delivery. Minimum order is {{min}}." })}
          </AppText>
        ) : null}
        {note ? (
          <View style={styles.notice}>
            <AppText variant="meta" style={styles.noticeText}>{note}</AppText>
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          size="lg"
          label={blocked ? t("hub.cart.goCheckout", { defaultValue: "Go to checkout" }) : t("hub.cart.goCheckoutTotal", { total: formatMoney(subtotal, currency), defaultValue: "Go to checkout · {{total}}" })}
          onPress={goCheckout}
          disabled={blocked}
        />
        {panel ? null : (
          <Pressable onPress={() => (cart.vendor?.slug ? router.replace(hubMarketplaceVendorPath(line, cart.vendor.slug) as never) : close())} accessibilityRole="button" style={styles.addMore}>
            <AppText variant="meta" style={styles.addMoreText}>{t("hub.cart.addMore", { defaultValue: "Add more" })}</AppText>
          </Pressable>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.surface },
  sheetColumn: { width: "100%", maxWidth: 560, alignSelf: "center" },
  head: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  headText: { flex: 1, minWidth: 0 },
  scroll: { flex: 1 },
  pad: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, gap: 12 },
  notice: { backgroundColor: colors.warningSurface, borderRadius: radius.row, padding: 12 },
  noticeText: { color: colors.warningText },
  line: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, backgroundColor: colors.surface },
  lineOff: { opacity: 0.8 },
  strike: { textDecorationLine: "line-through" },
  thumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: colors.paper, overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
  lineBody: { flex: 1, minWidth: 0, gap: 2 },
  stepper: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", marginTop: 6, backgroundColor: colors.fill, borderRadius: radius.pill, padding: 2 },
  stepBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  stepValue: { minWidth: 26, textAlign: "center" },
  subtotal: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  center: { textAlign: "center" },
  warn: { color: colors.warningText },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 4 },
  addMore: { alignItems: "center", minHeight: 44, justifyContent: "center" },
  addMoreText: { fontWeight: "600", color: colors.primaryText },
})
