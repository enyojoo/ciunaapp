import { useMemo } from "react"
import { Text, View } from "react-native"
import { useLocalSearchParams } from "expo-router"
import { useTranslation } from "react-i18next"
import { useHubProduct } from "@/lib/use-hub-product"
import { hubProductEffectivePrice } from "@/lib/money"
import { MarketplaceCheckout } from "@/components/marketplace-checkout"
import { HubTopBar } from "@/components/hub-top-bar"
import { hubLineHomePath } from "@/lib/hub"
import type { OptionSelection } from "@ciuna/shared"
import { optionsLabel, optionsPrice, productOptions, selectedOptions } from "@/lib/product-options"

function ProductCheckoutBody() {
  const { productId, options: raw } = useLocalSearchParams<{ productId: string; options?: string }>(),
    { data: product } = useHubProduct(productId),
    { t } = useTranslation("app")
  // Chosen on the product page. The server prices them from the product, so a stale or edited value is refused there.
  const options = useMemo<OptionSelection[]>(() => {
    try {
      const v = JSON.parse(String(raw || "[]"))
      return Array.isArray(v) ? v : []
    } catch {
      return []
    }
  }, [raw])
  const seed = useMemo(() => {
    if (!product) return undefined
    const currency = product.fixed_currency || product.default_input_currency || ""
    const groups = productOptions(product)
    const unitPrice = optionsPrice(hubProductEffectivePrice(product), groups, options)
    const picks = optionsLabel(selectedOptions(groups, options))
    const title = picks ? `${product.title} (${picks})` : product.title
    return {
      title,
      lines: [{ id: product.id, quantity: 1, title, unitPrice }],
      currency,
      total: unitPrice,
    }
  }, [product, options])
  return product ? (
    <MarketplaceCheckout
      source={{ kind: "product", hubProductId: productId, ...(options.length ? { options } : {}) }}
      customAmount={product.pricing_type === "user_input"}
      seed={seed}
      vendorSlug={product.vendor?.slug}
    />
  ) : (
    <Text>{t("marketplace.loading")}</Text>
  )
}

/** Same top bar as Food, store and product: back chip and the screen title. */
export default function ProductCheckout() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { t } = useTranslation("app")
  return (
    <View style={{ flex: 1 }}>
      <HubTopBar title={t("marketplace.checkout", { defaultValue: "Checkout" })} backHref={hubLineHomePath(String(slug || "food").toLowerCase())} />
      <ProductCheckoutBody />
    </View>
  )
}
