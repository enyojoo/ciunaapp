import assert from "node:assert/strict"
import { test } from "node:test"
import { bitbankerQuotePreviewAmount, defaultSendAmount, sendAmountForQuotePreview, sendRange } from "../src/money/send-amount-limits"

test("Office sets the smallest and largest transfer", () => {
  assert.deepEqual(sendRange("RUB", { min: 2000, max: 20000 }), { min: 2000, max: 20000 })
  assert.deepEqual(sendRange("USD", { min: 5, max: null }), { min: 5, max: null })
})

test("Office limits stay inside what the bank takes", () => {
  assert.deepEqual(sendRange("RUB", { min: 500, max: 900000 }), { min: 1000, max: 500000 })
  assert.deepEqual(sendRange("rub", null), { min: 1000, max: 500000 })
  assert.deepEqual(sendRange("USD", null), { min: null, max: null })
})

test("the amount field follows the range", () => {
  const range = sendRange("RUB", { min: 2000, max: 20000 })
  assert.equal(defaultSendAmount(range), "2000")
  assert.equal(defaultSendAmount({ min: null, max: null }), "10")
  assert.equal(sendAmountForQuotePreview("", range), 2000)
  // What they typed is never replaced by a limit.
  assert.equal(sendAmountForQuotePreview("30000", range), 30000)
  assert.equal(bitbankerQuotePreviewAmount("30000", range), null)
  assert.equal(bitbankerQuotePreviewAmount("1500", range), null)
  assert.equal(bitbankerQuotePreviewAmount("20000", range), 20000)
})
