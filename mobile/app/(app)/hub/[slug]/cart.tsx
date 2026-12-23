import { useLocalSearchParams } from "expo-router"
import { HubCartView } from "@/components/hub-cart-view"

/** The cart is a sheet over the store (MobileCart); a deep link with no store behind it opens it as a full screen. */
export default function HubCartScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  return <HubCartView line={String(slug || "").toLowerCase() as "food" | "mart"} />
}
