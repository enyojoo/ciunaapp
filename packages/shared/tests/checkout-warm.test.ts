import assert from "node:assert/strict"
import { test } from "node:test"
import { invalidateCheckoutWarm, isOnlyFlaggedConverted, markCartConverted, shouldSkipCartPreview, unmarkCartConverted } from "../src/marketplace/checkout-warm"

test("a cart flagged as ordered only in memory is checked with the server once; the flag can be cleared", () => {
  invalidateCheckoutWarm()
  assert.equal(isOnlyFlaggedConverted("c1"), false)
  markCartConverted("c1")
  // the preview is normally suppressed for an ordered cart, but a bare flag is not proof (the order may have been cancelled)
  assert.equal(shouldSkipCartPreview("c1"), true)
  assert.equal(isOnlyFlaggedConverted("c1"), true)
  unmarkCartConverted("c1")
  assert.equal(shouldSkipCartPreview("c1"), false)
  assert.equal(isOnlyFlaggedConverted("c1"), false)
})

test("invalidating the warm state forgets every flag", () => {
  markCartConverted("c2")
  invalidateCheckoutWarm("c2")
  assert.equal(isOnlyFlaggedConverted("c2"), false)
  markCartConverted("c3")
  invalidateCheckoutWarm()
  assert.equal(shouldSkipCartPreview("c3"), false)
})
