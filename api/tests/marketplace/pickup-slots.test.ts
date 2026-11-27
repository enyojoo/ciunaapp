import assert from "node:assert/strict"
import { test } from "node:test"
import { describeSchedule, earliestStart, findSlot, hasSlots, slotsFor, zonedToUtc, type SlotSettings } from "../../lib/marketplace/pickup-slots"
import { normalizeSchedule } from "../../lib/merchant/hours"

const moscow = (over: Partial<SlotSettings> = {}): SlotSettings => ({
  schedule: normalizeSchedule({ mon: [{ open: "10:00", close: "12:00" }], tue: [{ open: "10:00", close: "11:00" }] }),
  timeZone: "Europe/Moscow",
  slotMinutes: 30,
  prepMinutes: 30,
  daysAhead: 2,
  capacity: 2,
  ...over,
})
// Monday 16 Nov 2026, 06:00 UTC = 09:00 in Moscow (UTC+3, no daylight saving).
const monday9 = Date.UTC(2026, 10, 16, 6, 0)

test("slots follow the weekly hours in the point's own zone, in UTC", () => {
  const s = slotsFor(moscow(), monday9)
  assert.deepEqual(
    s.map((x) => x.start),
    ["2026-11-16T07:00:00.000Z", "2026-11-16T07:30:00.000Z", "2026-11-16T08:00:00.000Z", "2026-11-16T08:30:00.000Z", "2026-11-17T07:00:00.000Z", "2026-11-17T07:30:00.000Z"],
  )
  assert.equal(s[0].end, "2026-11-16T07:30:00.000Z")
  assert.ok(s.every((x) => x.available))
})

test("a slot must end by closing time: 11:45 is not offered when the shop closes at 12:00 with 30-minute slots", () => {
  const starts = slotsFor(moscow({ daysAhead: 1 }), monday9).map((x) => x.start)
  assert.equal(starts.includes("2026-11-16T08:45:00.000Z"), false)
  assert.equal(starts.at(-1), "2026-11-16T08:30:00.000Z")
})

test("prep time and the payment buffer remove slots that are too soon", () => {
  // 10:10 in Moscow: prep 30 + buffer 15 means nothing before 10:55, so 11:00 is the first slot.
  const now = Date.UTC(2026, 10, 16, 7, 10)
  assert.equal(earliestStart({ prepMinutes: 30 }, now), now + 45 * 60000)
  assert.equal(slotsFor(moscow({ daysAhead: 1 }), now)[0].start, "2026-11-16T08:00:00.000Z")
})

test("full slots stay in the list, marked, so the picker can strike them through", () => {
  const booked = new Map([["2026-11-16T07:00:00.000Z", 2], ["2026-11-16T07:30:00.000Z", 1]])
  const s = slotsFor(moscow({ daysAhead: 1 }), monday9, booked)
  assert.deepEqual([s[0].available, s[0].reason], [false, "full"])
  assert.equal(s[1].available, true)
})

test("the first day is the shop's local date, not the UTC date", () => {
  // Monday 20:00 UTC is already Tuesday 06:00 in Vladivostok (UTC+10); only Tuesday has hours there.
  const now = Date.UTC(2026, 10, 16, 20, 0)
  const s = slotsFor(moscow({ timeZone: "Asia/Vladivostok", daysAhead: 1 }), now)
  assert.equal(s[0].start, "2026-11-17T00:00:00.000Z")  // Tuesday 10:00 local = 00:00 UTC
})

test("a zone with daylight saving uses the offset in force on that day", () => {
  // New York fell back on Sunday 1 Nov 2026; 10:00 that day is EST (UTC-5) = 15:00 UTC.
  const settings = moscow({ timeZone: "America/New_York", schedule: normalizeSchedule({ sun: [{ open: "10:00", close: "11:00" }] }), daysAhead: 1 })
  const s = slotsFor(settings, Date.UTC(2026, 10, 1, 12, 0))
  assert.equal(s[0].start, "2026-11-01T15:00:00.000Z")
  assert.equal(zonedToUtc(2026, 11, 1, 600, "America/New_York"), Date.UTC(2026, 10, 1, 15, 0))
  // The day before, the clocks were still on summer time (UTC-4).
  assert.equal(zonedToUtc(2026, 10, 31, 600, "America/New_York"), Date.UTC(2026, 9, 31, 14, 0))
})

test("a point with no weekly hours has no slots", () => {
  assert.equal(hasSlots({}), false)
  assert.deepEqual(slotsFor(moscow({ schedule: {} }), monday9), [])
  assert.equal(hasSlots(moscow().schedule), true)
})

test("findSlot accepts a real slot and rejects one that is off the grid or too soon", () => {
  const s = moscow({ daysAhead: 1 })
  assert.ok(findSlot(s, "2026-11-16T07:30:00.000Z", monday9))
  assert.equal(findSlot(s, "2026-11-16T07:15:00.000Z", monday9), undefined)
  assert.equal(findSlot(s, "2026-11-16T05:30:00.000Z", monday9), undefined)
  assert.equal(findSlot(s, "not a date", monday9), undefined)
})

test("describeSchedule joins days with the same hours", () => {
  const w = normalizeSchedule({
    mon: [{ open: "10:00", close: "21:00" }], tue: [{ open: "10:00", close: "21:00" }], wed: [{ open: "10:00", close: "21:00" }],
    sat: [{ open: "10:00", close: "16:00" }],
  })
  assert.equal(describeSchedule(w), "Mon–Wed 10:00–21:00, Sat 10:00–16:00")
  assert.equal(describeSchedule({}), "")
})
