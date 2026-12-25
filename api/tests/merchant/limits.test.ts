import assert from "node:assert/strict"
import { test } from "node:test"
import { evaluateTransfer, limitWindows, normalizeLimit, withBankRange } from "../../lib/limits"

const PLAN = normalizeLimit({ level: 1, currency: "RUB", monthly_amount: "50000.00", daily_amount: "20000.00", min_per_transfer: "1000.00", max_per_transfer: "20000.00" })
const none = { month: 0, day: 0 }

test("day and month follow Moscow time", () => {
  // 22:30 UTC on the 31st is already 01:30 on the 1st in Moscow.
  const w = limitWindows(new Date("2026-10-31T22:30:00Z"))
  assert.equal(w.day.toISOString(), "2026-10-31T21:00:00.000Z")
  assert.equal(w.dayResetsAt.toISOString(), "2026-11-01T21:00:00.000Z")
  assert.equal(w.month.toISOString(), "2026-10-31T21:00:00.000Z")
  assert.equal(w.monthResetsAt.toISOString(), "2026-11-30T21:00:00.000Z")
  assert.equal(limitWindows(new Date("2026-12-15T12:00:00Z")).monthResetsAt.toISOString(), "2026-12-31T21:00:00.000Z")
})

test("no configured limit means no limit", () => {
  assert.equal(evaluateTransfer(undefined, none, 1e9, "RUB"), null)
})

test("a transfer is checked against minimum, maximum, the month and the day", () => {
  assert.equal(evaluateTransfer(PLAN, none, 5000, "RUB"), null)
  assert.deepEqual(evaluateTransfer(PLAN, none, 500, "RUB"), { code: "BELOW_MIN_TRANSFER", min: 1000, currency: "RUB" })
  assert.deepEqual(evaluateTransfer(PLAN, none, 30000, "RUB"), { code: "ABOVE_MAX_TRANSFER", max: 20000, currency: "RUB" })
  assert.deepEqual(evaluateTransfer(PLAN, { month: 45000, day: 0 }, 6000, "RUB"), { code: "LIMIT_EXCEEDED", remaining: 5000, currency: "RUB" })
  assert.deepEqual(evaluateTransfer(PLAN, { month: 15000, day: 15000 }, 6000, "RUB"), { code: "DAILY_LIMIT_EXCEEDED", remaining: 5000, currency: "RUB" })
  assert.equal(evaluateTransfer(PLAN, { month: 45000, day: 15000 }, 5000, "RUB"), null) // exactly the remainder fits
})

test("a plan without a daily cap is only limited by the month", () => {
  assert.equal(evaluateTransfer({ ...PLAN, daily_amount: null, max_per_transfer: null }, { month: 0, day: 40000 }, 30000, "RUB"), null)
})

test("only transfers sent in the limit's own currency are limited", () => {
  assert.equal(evaluateTransfer(PLAN, { month: 49999, day: 19999 }, 100000, "USD"), null)
})

test("an Office limit outside what the bank takes is brought inside it", () => {
  const low = withBankRange({ ...PLAN, min_per_transfer: 500, max_per_transfer: null })
  assert.equal(low.min_per_transfer, 1000)
  assert.equal(low.max_per_transfer, 500000)
  assert.deepEqual(evaluateTransfer(low, none, 700, "RUB"), { code: "BELOW_MIN_TRANSFER", min: 1000, currency: "RUB" })
  assert.equal(withBankRange({ ...PLAN, min_per_transfer: 2000 }).min_per_transfer, 2000)
})
