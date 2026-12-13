import { ProductCard } from "@/components/product-card"
import { MoreFromRail, RAIL_CARD_WIDTH } from "@/components/more-from-rail"
import type { HubProduct } from "@/lib/types"

/** "More from {store}" on the product page: the catalogue's own product cards in a sideways row (with the same + / stepper). */
export function HubRecommendedProducts({
  heading,
  products,
  cartLineSlug,
  onProductPress,
}: {
  heading: string
  products: HubProduct[]
  cartLineSlug?: "food" | "mart"
  onProductPress: (product: HubProduct) => void
}) {
  if (!products.length) return null
  return (
    <MoreFromRail heading={heading}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} cta="" showVendor={false} onPress={() => onProductPress(p)} cartLineSlug={cartLineSlug} style={{ width: RAIL_CARD_WIDTH }} />
      ))}
    </MoreFromRail>
  )
}
