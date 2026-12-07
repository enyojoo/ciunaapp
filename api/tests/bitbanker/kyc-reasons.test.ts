import test from "node:test"
import assert from "node:assert/strict"
import { kycReasonsFrom } from "../../lib/bitbanker/kyc-reasons"

test("provider codes become translatable keys, provider text never passes through", () => {
  assert.deepEqual(kycReasonsFrom({ errors: ["PassportFailed", "PhoneNumberFailed", "PassportAlreadyUsed", "INNFailed", "Weird"] }).sort(), ["other", "passport", "passport_used", "phone", "tax_id"])
})
test("reads nested data.errors and object entries", () => {
  assert.deepEqual(kycReasonsFrom({ data: { errors: [{ code: "PhoneNumberFailed" }] } }), ["phone"])
})
test("no errors means no reasons", () => {
  assert.deepEqual(kycReasonsFrom(null), [])
  assert.deepEqual(kycReasonsFrom({ is_verified_for_sbp: false }), [])
})
