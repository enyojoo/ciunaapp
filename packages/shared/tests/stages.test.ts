import test from "node:test"
import assert from "node:assert/strict"
import { orderLadder } from "../src/marketplace/stages"

const L = (mode: string, status: string, actions: string[], extra: object = {}) => orderLadder({ mode, status, actions, ready: false, ...extra })

test("every mode starts at New with Accept and Reject", () => {
  for (const mode of ["pickup", "delivery", "delivery_request", "digital", "in_person_appointment"]) {
    assert.deepEqual(L(mode, "new", ["accept", "reject"]), { column: "new", primary: "accept", canReject: true })
  }
})

test("pickup: Ready for pickup, then Hand over, then Complete when nobody collected", () => {
  assert.deepEqual(L("pickup", "preparing", ["ready", "handover"]), { column: "preparing", primary: "ready", canReject: false })
  assert.deepEqual(L("pickup", "preparing", ["ready", "handover"], { ready: true }), { column: "ready", primary: "handover", canReject: false })
  assert.equal(L("pickup", "preparing", ["ready", "handover"], { ready: true, notCollected: true }).primary, "complete")
})

test("own delivery: Out for delivery, then Mark delivered", () => {
  assert.equal(L("delivery", "preparing", ["out_for_delivery", "fulfill"]).primary, "out_for_delivery")
  const out = L("delivery", "preparing", ["out_for_delivery", "fulfill"], { ready: true })
  assert.deepEqual(out, { column: "ready", primary: "deliver", canReject: false })
})

test("delivery request: Arrange delivery moves it to Ready, then Mark delivered", () => {
  assert.deepEqual(L("delivery_request", "preparing", ["arrange_delivery", "fulfill"]), { column: "preparing", primary: "arrange_delivery", canReject: false })
  assert.deepEqual(L("delivery_request", "preparing", ["arrange_delivery", "fulfill"], { ready: true }), { column: "ready", primary: "deliver", canReject: false })
})

test("digital and bookings have no Ready column", () => {
  assert.deepEqual(L("digital", "accepted", ["fulfill"]), { column: "preparing", primary: "fulfill", canReject: false })
  assert.equal(L("in_person_appointment", "accepted", ["fulfill"]).column, "preparing")
})

test("start is never a button: an order still in accepted shows the real next step", () => {
  assert.equal(L("pickup", "accepted", ["start", "ready", "handover"]).primary, "ready")
  assert.equal(L("delivery", "accepted", ["start", "out_for_delivery", "fulfill"]).primary, "out_for_delivery")
  assert.equal(L("delivery_request", "accepted", ["start", "arrange_delivery", "fulfill"]).primary, "arrange_delivery")
})

test("finished and cancelled orders have no column or button", () => {
  assert.deepEqual(L("pickup", "completed", []), { column: null, primary: null, canReject: false })
  assert.deepEqual(L("delivery", "cancelled", []), { column: null, primary: null, canReject: false })
})
