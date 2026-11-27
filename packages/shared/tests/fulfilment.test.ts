import test from "node:test"
import assert from "node:assert/strict"
import {
  groupSlotsByDay, nextFreeDay, formatSlotTime, zonesDiffer, mapsUrl, safeTrackingUrl, pickupNeedsSlot,
  pickupStage, deliveryRequestStage, storeFulfilmentKind, isSlotError, isPointError,
} from "../src/marketplace/fulfilment"

const slot = (start: string, available = true) => ({ start, end: start, available, ...(available ? {} : { reason: "full" as const }) })

test("slots group by calendar day in the point's zone, not the device zone", () => {
  // 21:30 UTC on the 16th is 00:30 on the 17th in Moscow (UTC+3).
  const days = groupSlotsByDay([slot("2026-10-16T09:30:00Z"), slot("2026-10-16T21:30:00Z")], "Europe/Moscow")
  assert.deepEqual(days.map((d) => d.key), ["2026-10-16", "2026-10-17"])
  assert.equal(days[1].slots.length, 1)
})

test("a closed day between two open days still appears, with no slots", () => {
  const days = groupSlotsByDay([slot("2026-10-16T09:00:00Z"), slot("2026-10-19T09:00:00Z")], "Europe/Moscow")
  assert.deepEqual(days.map((d) => [d.key, d.slots.length]), [["2026-10-16", 1], ["2026-10-17", 0], ["2026-10-18", 0], ["2026-10-19", 1]])
  assert.equal(nextFreeDay(days, "2026-10-17")?.key, "2026-10-19")
})

test("full slots stay in the list and do not make a day free", () => {
  const days = groupSlotsByDay([slot("2026-10-16T09:00:00Z", false), slot("2026-10-17T09:00:00Z")], "Europe/Moscow")
  assert.equal(days[0].slots[0].reason, "full")
  assert.equal(nextFreeDay(days, "2026-10-15")?.key, "2026-10-17")
  assert.deepEqual(groupSlotsByDay([], "Europe/Moscow"), [])
})

test("slot times are 24-hour in the given zone", () => {
  assert.equal(formatSlotTime("2026-10-16T10:00:00Z", "Europe/Moscow"), "13:00")
  assert.equal(formatSlotTime("2026-10-16T10:00:00Z", "Europe/Samara"), "14:00")
  assert.equal(formatSlotTime("2026-10-16T21:05:00Z", "Europe/Moscow"), "00:05")
})

test("zones differ only when their clocks differ", () => {
  const at = new Date("2026-10-16T10:00:00Z")
  assert.equal(zonesDiffer("Europe/Moscow", "Europe/Moscow", at), false)
  assert.equal(zonesDiffer("Europe/Moscow", "Europe/Minsk", at), false)
  assert.equal(zonesDiffer("Europe/Samara", "Europe/Moscow", at), true)
})

test("maps link is a plain encoded text search", () => {
  assert.equal(mapsUrl(" ul. Tverskaya 12, Moscow "), "https://yandex.ru/maps/?text=ul.%20Tverskaya%2012%2C%20Moscow")
})

test("only https tracking links are shown", () => {
  assert.equal(safeTrackingUrl("https://go.yandex/track/1"), "https://go.yandex/track/1")
  assert.equal(safeTrackingUrl("http://x.test/1"), null)
  assert.equal(safeTrackingUrl("javascript:alert(1)"), null)
  assert.equal(safeTrackingUrl("not a url"), null)
  assert.equal(safeTrackingUrl(""), null)
})

test("a time is required only for a pickup point with weekly hours", () => {
  const points = [{ id: "a", slotsRequired: true }, { id: "b", slotsRequired: false }]
  assert.equal(pickupNeedsSlot({ fulfillmentMode: "pickup", pickupPoints: points, pickupPointId: "a" }), true)
  assert.equal(pickupNeedsSlot({ fulfillmentMode: "pickup", pickupPoints: points, pickupPointId: "b" }), false)
  assert.equal(pickupNeedsSlot({ fulfillmentMode: "delivery_request", pickupPoints: points, pickupPointId: "a" }), false)
})

test("error codes are sorted into slot and point problems", () => {
  assert.ok(isSlotError("SLOT_FULL") && isSlotError("SLOT_UNAVAILABLE") && isSlotError("SLOT_REQUIRED"))
  assert.ok(!isSlotError("PICKUP_UNAVAILABLE"))
  assert.ok(isPointError("PICKUP_UNAVAILABLE") && isPointError("PICKUP_POINT_INACTIVE"))
})

test("pickup order stages: preparing, ready, collected, not collected", () => {
  const base = { fulfillment_mode: "pickup", fulfillment_state: "in_progress", pickup_slot_end: "2026-10-16T10:30:00Z" }
  const now = Date.parse("2026-10-16T10:00:00Z")
  assert.equal(pickupStage(base, now), "preparing")
  assert.equal(pickupStage({ ...base, events: [{ kind: "ready", created_at: "x" }] }, now), "ready")
  const ready = { ...base, events: [{ kind: "ready", created_at: "x" }] }
  // Inside the 120-minute grace period after the slot ended the order is still ready.
  assert.equal(pickupStage(ready, Date.parse("2026-10-16T11:00:00Z")), "ready")
  assert.equal(pickupStage(ready, Date.parse("2026-10-16T13:00:00Z")), "not_collected")
  // The rule does not depend on the seller having marked it ready, so it agrees with Office.
  assert.equal(pickupStage(base, Date.parse("2026-10-16T13:00:00Z")), "not_collected")
  assert.equal(pickupStage({ ...base, fulfillment_state: "fulfilled" }, now), "collected")
  assert.equal(pickupStage({ ...base, fulfillment_state: "awaiting_acceptance" }, now), null)
  assert.equal(pickupStage({ ...base, fulfillment_mode: "delivery" }, now), null)
})

test("delivery request stages: waiting, arranged, delivered", () => {
  const base = { fulfillment_mode: "delivery_request", fulfillment_state: "accepted" }
  assert.equal(deliveryRequestStage(base), "waiting")
  assert.equal(deliveryRequestStage({ ...base, delivery: { carrier: "Yandex Go", arrangedAt: "x", updatedAt: "x" } }), "arranged")
  assert.equal(deliveryRequestStage({ ...base, events: [{ kind: "delivery_arranged", created_at: "x" }] }), "arranged")
  assert.equal(deliveryRequestStage({ ...base, fulfillment_state: "fulfilled" }), "delivered")
  assert.equal(deliveryRequestStage({ ...base, fulfillment_state: "awaiting_acceptance" }), null)
})

test("a store with delivery requests is no longer 'pickup only'", () => {
  assert.equal(storeFulfilmentKind(null), "unknown")
  assert.equal(storeFulfilmentKind({}), "unknown")
  assert.equal(storeFulfilmentKind({ delivery_zone_count: 0 }), "pickup_only")
  assert.equal(storeFulfilmentKind({ delivery_zone_count: 0, delivery_requests: true }), "request")
  assert.equal(storeFulfilmentKind({ delivery_zone_count: 0, delivery_requests: true, pickup_point_count: 2 }), "request_pickup")
  assert.equal(storeFulfilmentKind({ delivery_zone_count: 2, delivery_requests: true }), "zones")
})
