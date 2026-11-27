import assert from "node:assert/strict"
import { test } from "node:test"
import { modesOfProduct, modesOverlap, storeModes } from "../../lib/marketplace/service"

const none = { pickupPoints: 0, deliveryRequests: false, zones: 0 }

test("product modes: pickup is pickup only, delivery is any physical way, digital stands alone", () => {
  assert.deepEqual(modesOfProduct("pickup"), ["pickup"])
  assert.deepEqual(modesOfProduct("delivery"), ["pickup", "delivery_request", "delivery"])
  assert.deepEqual(modesOfProduct("digital"), ["digital"])
})

test("a delivery product offers exactly what the store has set up, pickup first", () => {
  const all = modesOfProduct("delivery")
  assert.deepEqual(storeModes(all, { pickupPoints: 2, deliveryRequests: true, zones: 3 }), ["pickup", "delivery_request", "delivery"])
  assert.deepEqual(storeModes(all, { pickupPoints: 1, deliveryRequests: true, zones: 0 }), ["pickup", "delivery_request"])
  assert.deepEqual(storeModes(all, { pickupPoints: 0, deliveryRequests: true, zones: 0 }), ["delivery_request"])
})

test("existing stores keep working: zones only still gives zone delivery", () => {
  assert.deepEqual(storeModes(modesOfProduct("delivery"), { pickupPoints: 0, deliveryRequests: false, zones: 2 }), ["delivery"])
})

test("a store with a backfilled pickup point and zones now offers both to a delivery product", () => {
  assert.deepEqual(storeModes(modesOfProduct("delivery"), { pickupPoints: 1, deliveryRequests: false, zones: 2 }), ["pickup", "delivery"])
})

test("a delivery product at a store with nothing set up keeps its own mode so checkout can say it cannot deliver", () => {
  assert.deepEqual(storeModes(modesOfProduct("delivery"), none), ["delivery"])
})

test("a pickup-only product is refused when the store has no pickup point", () => {
  assert.throws(() => storeModes(modesOfProduct("pickup"), { ...none, deliveryRequests: true, zones: 2 }), /PICKUP_UNAVAILABLE/)
  assert.deepEqual(storeModes(modesOfProduct("pickup"), { pickupPoints: 1, deliveryRequests: true, zones: 2 }), ["pickup"])
})

test("digital is untouched by store settings", () => {
  assert.deepEqual(storeModes(modesOfProduct("digital"), none), ["digital"])
})

test("cart: pickup-only and deliver-or-collect products can share a cart; digital cannot join a physical one", () => {
  assert.equal(modesOverlap("pickup", "delivery"), true)
  assert.equal(modesOverlap("delivery", "pickup"), true)
  assert.equal(modesOverlap("delivery", "delivery"), true)
  assert.equal(modesOverlap("pickup", "pickup"), true)
  assert.equal(modesOverlap("digital", "delivery"), false)
  assert.equal(modesOverlap("digital", "digital"), true)
})
