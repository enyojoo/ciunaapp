import { merchantRoute } from "@/lib/merchant/http"
import { resolveMerchantKyb } from "@/lib/merchant/service"

/** Requirements for each tier, resolved from the merchant's country and type. */
export const GET = merchantRoute(null, async (_req, { merchant }) => {
  const [t1, t2] = await Promise.all([resolveMerchantKyb(merchant, 1), resolveMerchantKyb(merchant, 2)])
  return { tiers: [t1, t2].filter(Boolean) }
})
