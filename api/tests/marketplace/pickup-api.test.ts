import assert from "node:assert/strict"
import { test } from "node:test"
import { cleanPointInput, holdsSlot, toPointInfo, type PickupPointRow } from "../../lib/marketplace/pickup-points"
import { pickupTimeLabel } from "../../lib/push-events"
import { cleanArrangement } from "../../lib/merchant/delivery-arrangement"
import { sellerActions, toSellerOrder } from "../../lib/merchant/orders"
import { MerchantError } from "../../lib/merchant/errors"

const code = (fn: () => unknown) => {
  try {
    fn()
  } catch (e) {
    return e instanceof MerchantError ? e.code : String(e)
  }
  return null
}
const opts = { create: true, defaultTimeZone: "Europe/Moscow" }

test("a new pickup point needs a name and an address, and gets the store's zone by default", () => {
  assert.equal(code(() => cleanPointInput({ address: "Tverskaya 12" }, opts)), "POINT_NAME_REQUIRED")
  assert.equal(code(() => cleanPointInput({ name: "Main", address: "ab" }, opts)), "POINT_ADDRESS_REQUIRED")
  const c = cleanPointInput({ name: " Main ", address: "Tverskaya 12, Moscow" }, opts)
  assert.deepEqual(c, { name: "Main", address: "Tverskaya 12, Moscow", time_zone: "Europe/Moscow" })
})

test("slot settings are checked: slot length, prep, days ahead, capacity, zone, hours", () => {
  const base = { name: "Main", address: "Tverskaya 12" }
  assert.equal(code(() => cleanPointInput({ ...base, slotMinutes: 20 }, opts)), "POINT_SLOT_INVALID")
  assert.equal(code(() => cleanPointInput({ ...base, prepMinutes: -1 }, opts)), "POINT_PREP_INVALID")
  assert.equal(code(() => cleanPointInput({ ...base, daysAhead: 15 }, opts)), "POINT_DAYS_INVALID")
  assert.equal(code(() => cleanPointInput({ ...base, capacity: 0 }, opts)), "POINT_CAPACITY_INVALID")
  assert.equal(code(() => cleanPointInput({ ...base, timeZone: "Mars/Olympus" }, opts)), "POINT_TIMEZONE_INVALID")
  assert.equal(code(() => cleanPointInput({ ...base, schedule: { mon: [{ open: "20:00", close: "10:00" }] } }, opts)), "HOURS_INVALID")
  const ok = cleanPointInput({ ...base, slotMinutes: 60, prepMinutes: 45, daysAhead: 7, capacity: 3, schedule: { mon: [{ open: "10:00", close: "18:00" }] }, active: false }, opts)
  assert.equal(ok.slot_minutes, 60)
  assert.equal(ok.capacity, 3)
  assert.equal(ok.active, false)
})

test("an update only touches the fields it sends", () => {
  const c = cleanPointInput({ capacity: 4 }, { create: false, defaultTimeZone: "Europe/Moscow" })
  assert.deepEqual(c, { capacity: 4 })
  assert.equal(code(() => cleanPointInput({ name: "  " }, { create: false, defaultTimeZone: "Europe/Moscow" })), "POINT_NAME_REQUIRED")
})

test("the buyer sees the seller's own hours text, else the weekly hours written out, and whether a time must be chosen", () => {
  const row = { id: "p", vendor_id: "v", name: "Main", address: "Tverskaya 12", note: null, hours_text: null, schedule: { mon: [{ open: "10:00", close: "20:00" }] }, time_zone: "Europe/Moscow", slot_minutes: 30, prep_minutes: 30, days_ahead: 3, capacity: 2, active: true, sort: 0 } as PickupPointRow
  assert.deepEqual(toPointInfo(row), { id: "p", name: "Main", address: "Tverskaya 12", hoursText: "Mon 10:00–20:00", slotsRequired: true, timeZone: "Europe/Moscow" })
  const legacy = { ...row, schedule: {}, hours_text: "Mon-Sat 10:00-20:00" }
  assert.deepEqual([toPointInfo(legacy).hoursText, toPointInfo(legacy).slotsRequired], ["Mon-Sat 10:00-20:00", false])
})

test("a slot is held by paid and being-paid orders, and by unpaid ones only inside their payment time", () => {
  const now = Date.parse("2026-11-16T10:00:00Z")
  const later = "2026-11-16T10:10:00Z", earlier = "2026-11-16T09:50:00Z"
  assert.equal(holdsSlot({ payment_state: "paid", payment_deadline: earlier }, now), true)
  assert.equal(holdsSlot({ payment_state: "processing", payment_deadline: earlier }, now), true)
  assert.equal(holdsSlot({ payment_state: "awaiting_payment", payment_deadline: later }, now), true)
  assert.equal(holdsSlot({ payment_state: "awaiting_payment", payment_deadline: earlier }, now), false)
  assert.equal(holdsSlot({ payment_state: "expired", payment_deadline: later }, now), false)
})

test("delivery details: carrier required, cost needs a currency, tracking link must be http(s)", () => {
  assert.equal(code(() => cleanArrangement({})), "CARRIER_REQUIRED")
  assert.equal(code(() => cleanArrangement({ carrier: "Yandex Go", feeAmount: -1, feeCurrency: "RUB" })), "DELIVERY_FEE_INVALID")
  assert.equal(code(() => cleanArrangement({ carrier: "Yandex Go", feeAmount: 300 })), "DELIVERY_FEE_CURRENCY_INVALID")
  assert.equal(code(() => cleanArrangement({ carrier: "Yandex Go", trackingUrl: "javascript:alert(1)" })), "TRACKING_URL_INVALID")
  assert.deepEqual(cleanArrangement({ carrier: " Yandex Go ", feeAmount: "300.456", feeCurrency: "rub", etaText: "2:10 to 2:40 PM", trackingUrl: "https://go.yandex/x" }), {
    carrier: "Yandex Go", feeAmount: 300.46, feeCurrency: "RUB", etaText: "2:10 to 2:40 PM", trackingUrl: "https://go.yandex/x",
  })
  assert.deepEqual(cleanArrangement({ carrier: "Own courier" }), { carrier: "Own courier" })
})

const base = { payment_state: "paid", exception_reason: null, line: "food" }
test("seller actions by mode: pickup hands over with a code, a delivery request is arranged then delivered", () => {
  const pickup = { ...base, fulfillment_mode: "pickup" }
  assert.deepEqual(sellerActions({ ...pickup, fulfillment_state: "accepted" }), ["start", "ready", "handover"])
  assert.deepEqual(sellerActions({ ...pickup, fulfillment_state: "in_progress" }), ["ready", "handover"])
  const request = { ...base, fulfillment_mode: "delivery_request" }
  assert.deepEqual(sellerActions({ ...request, fulfillment_state: "accepted" }), ["start", "arrange_delivery", "fulfill"])
  assert.deepEqual(sellerActions({ ...request, fulfillment_state: "in_progress" }), ["arrange_delivery", "fulfill"])
  // Other modes and the first step are unchanged.
  assert.deepEqual(sellerActions({ ...pickup, fulfillment_state: "awaiting_acceptance" }), ["accept", "reject"])
  assert.deepEqual(sellerActions({ ...base, fulfillment_mode: "delivery", fulfillment_state: "accepted" }), ["start", "out_for_delivery", "fulfill"])
  assert.deepEqual(sellerActions({ ...pickup, fulfillment_state: "accepted", exception_reason: "LATE_PAYMENT" }), [])
})

test("the seller's view of a pickup order never contains the pickup code", () => {
  const o = toSellerOrder({
    id: "o1", public_id: "T-1", line: "food", payment_state: "paid", fulfillment_state: "accepted", fulfillment_mode: "pickup",
    pickup_code: "4821", pickup_point_id: "p1", pickup_slot_start: "2026-11-16T07:00:00Z", pickup_slot_end: "2026-11-16T07:30:00Z",
    snapshot: { pickupPointName: "Tverskaya 12", pickupLocation: "Tverskaya 12, Moscow", pickupTimeZone: "Europe/Moscow", lines: [], totals: null },
  })
  assert.equal(JSON.stringify(o).includes("4821"), false)
  assert.equal(o.pickup?.codeRequired, true)
  assert.equal(o.pickup?.pointName, "Tverskaya 12")
  assert.equal(o.pickup?.slot?.start, "2026-11-16T07:00:00Z")
  assert.equal(o.deliveryRequest, null)
})

test("the seller's view of a delivery request carries the buyer's window and note", () => {
  const o = toSellerOrder({
    id: "o2", public_id: "T-2", line: "mart", payment_state: "paid", fulfillment_state: "accepted", fulfillment_mode: "delivery_request",
    snapshot: { deliveryAddressLine: "Arbat 7, Moscow", deliveryWindow: "evening", deliveryNote: "Gate code 1234", lines: [], totals: null },
  })
  assert.deepEqual([o.deliveryRequest?.window, o.deliveryRequest?.note, o.pickup], ["evening", "Gate code 1234", null])
})

test("the pickup reminder names the slot time on the shop's clock", () => {
  assert.equal(pickupTimeLabel("2026-11-16T10:00:00Z", "Europe/Moscow", "en"), "13:00")
  assert.equal(pickupTimeLabel("2026-11-16T10:00:00Z", "Asia/Vladivostok", "ru"), "20:00")
  assert.equal(pickupTimeLabel("not a date", "Europe/Moscow"), "")
})
