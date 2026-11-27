import { DAYS, type Day, type Schedule } from "@/lib/merchant/hours"

/** The settings that decide a pickup point's slots. Column names in `vendor_pickup_points` are snake_case; the API maps them. */
export type SlotSettings = {
  schedule: Schedule
  timeZone: string
  slotMinutes: number
  prepMinutes: number
  daysAhead: number
  capacity: number
}
export type Slot = { start: string; end: string; available: boolean; reason?: "full" }

/** A buyer needs this much time after the seller's prep time to pay before the slot is offered. */
export const SLOT_PAYMENT_BUFFER_MINUTES = 15

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number)
  return h * 60 + m
}

/** Offset of `timeZone` from UTC at an instant, in ms (positive east of Greenwich). */
function offsetMs(at: number, timeZone: string): number {
  const p = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(at))
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value)
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - Math.floor(at / 1000) * 1000
}

/** Wall-clock time in a zone to a UTC instant. Handles zones that change their offset (the second pass settles the change). */
export function zonedToUtc(year: number, month: number, day: number, minutesOfDay: number, timeZone: string): number {
  const naive = Date.UTC(year, month - 1, day, 0, minutesOfDay)
  const first = naive - offsetMs(naive, timeZone)
  return naive - offsetMs(first, timeZone)
}

/** Calendar date and weekday in a zone for an instant. */
function localDate(at: number, timeZone: string): { year: number; month: number; day: number; dow: Day } {
  const p = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", weekday: "short" }).formatToParts(new Date(at))
  const g = (t: string) => p.find((x) => x.type === t)?.value || ""
  return { year: Number(g("year")), month: Number(g("month")), day: Number(g("day")), dow: g("weekday").slice(0, 3).toLowerCase() as Day }
}

/** Earliest start a buyer can book: the seller's prep time plus a payment buffer. */
export function earliestStart(settings: Pick<SlotSettings, "prepMinutes">, now: number): number {
  return now + (settings.prepMinutes + SLOT_PAYMENT_BUFFER_MINUTES) * 60000
}

/** True when the point has weekly hours, so buyers pick a time. Without them a point shows its text hours and has no slot step. */
export const hasSlots = (schedule: Schedule): boolean => Object.values(schedule || {}).some((r) => Array.isArray(r) && r.length > 0)

/**
 * Slots for the next `daysAhead` calendar days (today counts as the first) in the point's own time zone.
 * `booked` maps a slot's start (ISO, UTC) to the number of orders holding it. Slots that start before the earliest
 * bookable time are left out; full ones are kept and marked so the picker can strike them through.
 */
export function slotsFor(s: SlotSettings, now: number, booked: Map<string, number> = new Map()): Slot[] {
  if (!hasSlots(s.schedule)) return []
  const out: Slot[] = []
  const min = earliestStart(s, now)
  const today = localDate(now, s.timeZone)
  for (let i = 0; i < s.daysAhead; i++) {
    const cal = new Date(Date.UTC(today.year, today.month - 1, today.day + i))
    const year = cal.getUTCFullYear(), month = cal.getUTCMonth() + 1, day = cal.getUTCDate()
    const dow = DAYS[(cal.getUTCDay() + 6) % 7]
    for (const r of s.schedule[dow] || []) {
      const open = toMinutes(r.open), close = toMinutes(r.close)
      for (let m = open; m + s.slotMinutes <= close; m += s.slotMinutes) {
        const start = zonedToUtc(year, month, day, m, s.timeZone)
        if (start < min) continue
        const iso = new Date(start).toISOString()
        const taken = booked.get(iso) || 0
        out.push({ start: iso, end: new Date(start + s.slotMinutes * 60000).toISOString(), available: taken < s.capacity, ...(taken >= s.capacity ? { reason: "full" as const } : {}) })
      }
    }
  }
  return out
}

/** The slot a buyer asked for, when it is one of the point's bookable slots (ignoring capacity, which is checked when the order is placed). */
export function findSlot(s: SlotSettings, startIso: string, now: number): Slot | undefined {
  const t = Date.parse(startIso)
  if (!Number.isFinite(t)) return undefined
  return slotsFor(s, now).find((x) => Date.parse(x.start) === t)
}

const SHORT: Record<Day, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" }

/** "Mon–Fri 10:00–21:00, Sat 10:00–16:00": runs of days with the same hours are joined. Used where only a line of text fits. */
export function describeSchedule(schedule: Schedule): string {
  const key = (d: Day) => (schedule[d] || []).map((r) => `${r.open}–${r.close}`).join(", ")
  const parts: string[] = []
  let i = 0
  while (i < DAYS.length) {
    const k = key(DAYS[i])
    if (!k) { i++; continue }
    let j = i
    while (j + 1 < DAYS.length && key(DAYS[j + 1]) === k) j++
    parts.push(`${j > i ? `${SHORT[DAYS[i]]}–${SHORT[DAYS[j]]}` : SHORT[DAYS[i]]} ${k}`)
    i = j + 1
  }
  return parts.join(", ")
}
