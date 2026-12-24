import { merchantRoute } from "@/lib/merchant/http"
import { assert } from "@/lib/merchant/errors"
import { payoutCodeRequired, sendPayoutCode } from "@/lib/merchant/confirm-code"
import { assertTwoStep } from "@/lib/merchant/two-step"

/** Emails the business owner the code that the next payout method change needs. */
export const POST = merchantRoute("payouts", async (req, { user, merchant }) => {
  await assertTwoStep(req, user.id, merchant.id)
  assert(await payoutCodeRequired(merchant), "NOT_AVAILABLE", 409)
  return sendPayoutCode(merchant, user.id)
})
