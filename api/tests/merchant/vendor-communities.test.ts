import test from "node:test"
import assert from "node:assert/strict"
import { parseVendorCommunities } from "../../lib/hub/vendor-communities"

test("parseVendorCommunities keeps known unique ids", () => {
  assert.deepEqual(parseVendorCommunities(["nigerian", "chinese"]), ["nigerian", "chinese"])
  assert.deepEqual(parseVendorCommunities([]), [])
})

test("parseVendorCommunities rejects bad input", () => {
  assert.throws(() => parseVendorCommunities("nigerian"), /COMMUNITIES_INVALID/)
  assert.throws(() => parseVendorCommunities(["klingon"]), /COMMUNITIES_INVALID/)
  assert.throws(() => parseVendorCommunities(["indian", "indian"]), /COMMUNITIES_INVALID/)
  assert.throws(() => parseVendorCommunities(["nigerian", "african", "chinese", "indian", "arab", "turkish"]), /COMMUNITIES_INVALID/)
})
