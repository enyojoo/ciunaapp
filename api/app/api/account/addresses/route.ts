import { authedRoute, readJson } from "@/lib/merchant/http"
import { MerchantError } from "@/lib/merchant/errors"
import { rateLimit } from "@/lib/rate-limit"
import { createAddress, listAddresses, MAX_ADDRESSES } from "@/lib/account/addresses"

export const dynamic = "force-dynamic"

/** The caller's saved delivery addresses, default first. */
export const GET = authedRoute(async (_req, user) => ({ addresses: await listAddresses(user.id), max: MAX_ADDRESSES }))

/** Save an address: { addressLine, phone, label?, recipientName?, city?, district?, note?, isDefault? } -> { address } */
export const POST = authedRoute(async (req, user) => {
  if (!(await rateLimit(`address:${user.id}`, 30, 60))) throw new MerchantError("RATE_LIMITED", 429)
  return { address: await createAddress(user.id, await readJson(req)) }
})
