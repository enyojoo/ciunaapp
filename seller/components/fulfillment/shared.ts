import { api } from "@/lib/api"

export const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const
export type DayKey = (typeof DAY_KEYS)[number]
export type Range = { open: string; close: string }
export type Sched = Record<DayKey, Range[]>
export const emptySched = (): Sched => ({ mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] })

/** Same weekly shape as the store hours editor: a missing or empty day is closed. */
export function toSched(raw: Partial<Record<DayKey, Range[]>> | null | undefined): Sched {
  const out = emptySched()
  for (const d of DAY_KEYS) out[d] = (raw?.[d] ?? []).map((r) => ({ open: r.open, close: r.close }))
  return out
}
export const hasHours = (s: Sched) => DAY_KEYS.some((d) => s[d].length > 0)
export const scheduleBody = (s: Sched) => Object.fromEntries(DAY_KEYS.filter((d) => s[d].length).map((d) => [d, s[d]]))

export type SlotMinutes = 15 | 30 | 60
export interface PickupPoint {
  id: string
  name: string
  address: string
  note: string | null
  hoursText: string | null
  schedule: Partial<Record<DayKey, Range[]>> | null
  timeZone: string
  slotMinutes: SlotMinutes
  prepMinutes: number
  daysAhead: number
  capacity: number
  active: boolean
  sort: number
  slotsEnabled: boolean
  /** Paid orders still to be handed over that use this point (0 when the API does not say). */
  openOrders?: number
}
export interface PickupPointInput {
  name?: string; address?: string; note?: string; hoursText?: string
  schedule?: Partial<Record<DayKey, Range[]>>
  timeZone?: string; slotMinutes?: number; prepMinutes?: number; daysAhead?: number; capacity?: number; active?: boolean
}

export const POINTS_KEY = "pickup-points"
export const MAX_POINTS = 20

// Typed helpers over /api/merchant/pickup-points (permission "catalog"). Errors arrive as ApiError with the codes listed in errorField.
export const listPickupPoints = () => api<{ points: PickupPoint[] }>("/api/merchant/pickup-points").then((r) => r.points)
export const createPickupPoint = (body: PickupPointInput) => api<{ point: PickupPoint }>("/api/merchant/pickup-points", { method: "POST", json: body }).then((r) => r.point)
export const updatePickupPoint = (id: string, body: PickupPointInput) => api<{ point: PickupPoint }>(`/api/merchant/pickup-points/${encodeURIComponent(id)}`, { method: "PATCH", json: body }).then((r) => r.point)
/** A point that orders refer to is switched off instead of deleted; `deactivated` says which happened. */
export const deletePickupPoint = (id: string) => api<{ deactivated: boolean }>(`/api/merchant/pickup-points/${encodeURIComponent(id)}`, { method: "DELETE" })

export type PointField = "name" | "address" | "hours" | "slot" | "prep" | "days" | "capacity"
/** Which field an error code belongs under. Codes not listed here (time zone, too many points, network) show as a banner. */
export const errorField: Record<string, PointField> = {
  POINT_NAME_REQUIRED: "name", POINT_NAME_TAKEN: "name", POINT_ADDRESS_REQUIRED: "address",
  HOURS_INVALID: "hours", HOURS_OVERLAP: "hours", POINT_SLOT_INVALID: "slot", POINT_PREP_INVALID: "prep", POINT_DAYS_INVALID: "days", POINT_CAPACITY_INVALID: "capacity",
}

export interface PointDraft { name: string; address: string; note: string; sched: Sched; slotMinutes: SlotMinutes; prep: string; days: string; capacity: string; active: boolean }

export const newDraft = (): PointDraft => ({ name: "", address: "", note: "", sched: emptySched(), slotMinutes: 30, prep: "30", days: "3", capacity: "2", active: true })
export const draftOf = (p: PickupPoint): PointDraft => ({ name: p.name, address: p.address, note: p.note ?? "", sched: toSched(p.schedule), slotMinutes: p.slotMinutes, prep: String(p.prepMinutes), days: String(p.daysAhead), capacity: String(p.capacity), active: p.active })
const wholeNumber = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN)
export const bodyOf = (d: PointDraft): PointDraftBody => ({ name: d.name.trim(), address: d.address.trim(), note: d.note.trim(), schedule: scheduleBody(d.sched), slotMinutes: d.slotMinutes, prepMinutes: wholeNumber(d.prep), daysAhead: wholeNumber(d.days), capacity: wholeNumber(d.capacity), active: d.active })
type PointDraftBody = Required<Pick<PickupPointInput, "name" | "address" | "note" | "schedule" | "slotMinutes" | "prepMinutes" | "daysAhead" | "capacity" | "active">>

/** The same checks the API makes, so the seller sees the error under the field before sending. Values are error codes (`errors.<CODE>`). */
export function validateDraft(d: PointDraft): Partial<Record<PointField, string>> {
  const e: Partial<Record<PointField, string>> = {}
  if (!d.name.trim()) e.name = "POINT_NAME_REQUIRED"
  if (!d.address.trim()) e.address = "POINT_ADDRESS_REQUIRED"
  for (const day of DAY_KEYS) {
    const rs = d.sched[day]
    if (rs.some((r) => !r.open || !r.close || r.open >= r.close)) { e.hours = "HOURS_INVALID"; break }
    const sorted = [...rs].sort((a, b) => a.open.localeCompare(b.open))
    if (sorted.some((r, i) => i > 0 && r.open < sorted[i - 1].close)) { e.hours = "HOURS_OVERLAP"; break }
  }
  const prep = wholeNumber(d.prep), days = wholeNumber(d.days), cap = wholeNumber(d.capacity)
  if (!(prep >= 0 && prep <= 1440)) e.prep = "POINT_PREP_INVALID"
  if (!(days >= 1 && days <= 14)) e.days = "POINT_DAYS_INVALID"
  if (!(cap >= 1 && cap <= 1000)) e.capacity = "POINT_CAPACITY_INVALID"
  return e
}

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** Local weekday index (0 = Monday) and minutes since midnight in `tz` at `at`. */
function localNow(at: number, tz: string): { dow: number; minutes: number } {
  let parts: Intl.DateTimeFormatPart[]
  try { parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at) } catch { parts = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at) }
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? ""
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(g("weekday"))
  return { dow: dow < 0 ? 0 : dow, minutes: Number(g("hour")) * 60 + Number(g("minute")) }
}
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`

/** Minutes the buyer is given to pay before a slot can be taken; the API adds the same buffer to prep time. */
export const PAYMENT_BUFFER_MINUTES = 15

/**
 * What the buyer would be offered: the first day (within days ahead) that has a free slot, and its start times.
 * Slots start on the open time, step by the slot length and must end by closing time. Today's slots start after now plus prep time plus the payment buffer.
 * An approximation of api/lib/marketplace/pickup-slots.ts for the live preview; capacity and existing orders are not known here.
 */
export function previewSlots(d: Pick<PointDraft, "sched" | "slotMinutes" | "prep" | "days">, tz: string, now = Date.now()): { dayOffset: number; times: string[] } | null {
  const prep = Math.max(0, wholeNumber(d.prep) || 0)
  const days = Math.min(14, Math.max(1, wholeNumber(d.days) || 1))
  const { dow, minutes } = localNow(now, tz)
  for (let off = 0; off < days; off++) {
    const day = DAY_KEYS[(dow + off) % 7]
    const earliest = off === 0 ? minutes + prep + PAYMENT_BUFFER_MINUTES : 0
    const times: string[] = []
    for (const r of d.sched[day]) {
      if (!r.open || !r.close || r.open >= r.close) continue
      for (let s = toMin(r.open); s + d.slotMinutes <= toMin(r.close); s += d.slotMinutes) if (s >= earliest) times.push(hhmm(s))
    }
    if (times.length) return { dayOffset: off, times: times.sort() }
  }
  return null
}

/** "Mon–Fri 10:00–21:00 · Sat 11:00–18:00": consecutive days with the same hours are joined. Null when no day has hours. */
export function hoursSummary(sched: Sched, locale: string): string | null {
  const name = (i: number) => new Date(2026, 9, 19 + i).toLocaleDateString(locale, { weekday: "short" })
  const sig = (d: DayKey) => [...sched[d]].sort((a, b) => a.open.localeCompare(b.open)).map((r) => `${r.open}–${r.close}`).join(", ")
  const groups: Array<{ from: number; to: number; sig: string }> = []
  DAY_KEYS.forEach((d, i) => {
    const s = sig(d)
    if (!s) return
    const last = groups[groups.length - 1]
    if (last && last.sig === s && last.to === i - 1) last.to = i
    else groups.push({ from: i, to: i, sig: s })
  })
  if (!groups.length) return null
  return groups.map((g) => `${g.from === g.to ? name(g.from) : `${name(g.from)}–${name(g.to)}`} ${g.sig}`).join(" · ")
}
