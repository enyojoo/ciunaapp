import { merchantRoute } from "@/lib/merchant/http"
import { loadGuideOverrides } from "@/lib/marketplace/carrier-guide-store"

/** The texts Office has changed in the "How to send an order" guides. The built-in texts ship with the shared package; the seller app merges them. */
export const GET = merchantRoute(null, async () => ({ overrides: await loadGuideOverrides() }))
