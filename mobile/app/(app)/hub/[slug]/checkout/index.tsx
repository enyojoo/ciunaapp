import { useAuth } from "@/lib/auth-context"
import { PageSkeleton } from "@/components/page-skeleton"
import { useEffect, useMemo, useState } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { StyleSheet, Text, View } from "react-native"
import { useLocalSearchParams } from "expo-router"
import { useTranslation } from "react-i18next"
import { refreshHubCartByLine, useHubCartByLine } from "@/lib/hub-cart"
import { MarketplaceCheckout } from "@/components/marketplace-checkout"
import { cartUnitPrice, optionsLabel } from "@/lib/product-options"
import type { HubCart } from "@/lib/types"
import { colors, type as typeSize } from "@/lib/theme"
import { HubTopBar } from "@/components/hub-top-bar"
import { hubLineHomePath } from "@/lib/hub"

type CheckoutSeed = {
  title: string
  lines: { id: string; quantity: number; title: string; unitPrice: number }[]
  currency: string
  total?: number
  /** The store's slug, kept with the seed so the pickup times can be fetched after a restart. */
  vendorSlug?: string
}

function cartSeed(cart: HubCart): CheckoutSeed {
  const lines = cart.items
    .filter((i) => !i.unavailable && i.product)
    .map((i) => ({
      id: i.id,
      quantity: i.quantity,
      title: i.options?.length ? `${i.product!.title} (${optionsLabel(i.options)})` : i.product!.title,
      unitPrice: cartUnitPrice(i),
    }))
  const currency =
    cart.items.find((i) => i.product)?.product?.fixed_currency ||
    cart.items.find((i) => i.product)?.product?.default_input_currency ||
    ""
  return {
    title: cart.vendor?.name || "Cart",
    lines,
    currency,
    total: lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0),
    vendorSlug: cart.vendor?.slug,
  }
}

function HubCartCheckout() {
  const { profile } = useAuth()
  const { slug } = useLocalSearchParams<{ slug: string }>(),
    { cart, loading } = useHubCartByLine(slug as "food" | "mart"),
    { t } = useTranslation("app")
  const [saved, setSaved] = useState<string | null>(cart?.id ?? null)
  // The first render has no cart yet (it is still being fetched), and a cart held in memory may be an old one. Until the server
  // has answered, neither it nor the cart remembered in storage is used: it is usually an older, already ordered cart, and opening checkout on it replays that order's
  // payment view (or a 409) instead of starting the new order at Details.
  const [fetched, setFetched] = useState(false)
  useEffect(() => {
    let on = true
    void refreshHubCartByLine(slug as "food" | "mart").finally(() => {
      if (on) setFetched(true)
    })
    return () => {
      on = false
    }
  }, [slug])
  const [savedSeed, setSavedSeed] = useState<CheckoutSeed | undefined>()
  const liveSeed = useMemo(
    () => (cart && cart.items.length ? cartSeed(cart) : undefined),
    [cart],
  )
  useEffect(() => {
    let active = true
    const key = `marketplace:cart:${profile?.id}:${slug}`
    const seedKey = `${key}:seed`
    if (cart) {
      void AsyncStorage.setItem(key, cart.id)
      setSaved(cart.id)
      if (liveSeed) {
        void AsyncStorage.setItem(seedKey, JSON.stringify(liveSeed))
        setSavedSeed(liveSeed)
      }
    } else if (fetched && !loading)
      void Promise.all([AsyncStorage.getItem(key), AsyncStorage.getItem(seedKey)]).then(
        ([id, seedRaw]) => {
          if (!active) return
          setSaved(id)
          if (seedRaw) {
            try {
              setSavedSeed(JSON.parse(seedRaw) as CheckoutSeed)
            } catch {
              setSavedSeed(undefined)
            }
          }
        },
      )
    return () => {
      active = false
    }
  }, [profile?.id, slug, cart?.id, loading, liveSeed, fetched])
  const id = fetched ? cart?.id || (!loading ? saved : null) : null
  const seed = liveSeed || (fetched ? savedSeed : undefined)
  const forgetCart = () => {
    const key = `marketplace:cart:${profile?.id}:${slug}`
    void AsyncStorage.multiRemove([key, `${key}:seed`])
    setSaved(null)
    setSavedSeed(undefined)
    void refreshHubCartByLine(slug as "food" | "mart")
  }
  if (id) return <MarketplaceCheckout source={{ kind: "cart", cartId: id }} seed={seed} vendorSlug={seed?.vendorSlug || cart?.vendor?.slug} lineSlug={String(slug)} onCartGone={forgetCart} />
  if (!fetched || loading || saved === null) {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <PageSkeleton variant="form" />
      </View>
    )
  }
  return (
    <View style={styles.boot}>
      <Text style={styles.empty}>{t("marketplace.emptyCart")}</Text>
    </View>
  )
}

/** Same top bar as Food, store and product: back chip and the screen title. */
export default function HubCartCheckoutScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { t } = useTranslation("app")
  return (
    <View style={{ flex: 1 }}>
      <HubTopBar title={t("marketplace.checkout", { defaultValue: "Checkout" })} backHref={hubLineHomePath(String(slug || "food").toLowerCase())} />
      <HubCartCheckout />
    </View>
  )
}

const styles = StyleSheet.create({
  boot: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.paper },
  empty: { fontSize: typeSize.body, color: colors.muted, textAlign: "center" },
})
