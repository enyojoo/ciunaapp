import type { DeliveryArrangement, DeliveryWindow, FulfillmentMode } from "./types"

/** One pickup slot as the pickup-slots endpoint returns it. */
export interface PickupSlot {
  start: string
  end: string
  available: boolean
  reason?: "full"
}

export interface SlotDay {
  /** Calendar date in the point's zone, YYYY-MM-DD. */
  key: string
  /** Noon of that date in UTC terms; only for labels (weekday, day number). Never a slot time. */
  labelAt: Date
  slots: PickupSlot[]
}

/** Calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function dateKeyInZone(iso: string | number | Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso))
  const g = (t: string) => parts.find((p) => p.type === t)?.value || ""
  return `${g("year")}-${g("month")}-${g("day")}`
}

function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Label date for a calendar key: noon UTC, formatted with timeZone "UTC" so the weekday and day number never shift. */
const labelDate = (key: string) => new Date(`${key}T12:00:00Z`)

/**
 * Groups slots by calendar day in the point's zone and fills the days between the first and last slot, so a closed day
 * still shows in the date strip (with no slots) and can say so.
 */
export function groupSlotsByDay(slots: PickupSlot[], timeZone: string): SlotDay[] {
  const sorted = [...slots].sort((a, b) => a.start.localeCompare(b.start))
  if (!sorted.length) return []
  const map = new Map<string, PickupSlot[]>()
  for (const s of sorted) {
    const k = dateKeyInZone(s.start, timeZone)
    map.set(k, [...(map.get(k) || []), s])
  }
  const first = dateKeyInZone(sorted[0].start, timeZone)
  const last = dateKeyInZone(sorted[sorted.length - 1].start, timeZone)
  const days: SlotDay[] = []
  for (let k = first, guard = 0; k <= last && guard < 60; k = addDays(k, 1), guard++) {
    days.push({ key: k, labelAt: labelDate(k), slots: map.get(k) || [] })
  }
  return days
}

export const dayHasFreeSlot = (d: SlotDay): boolean => d.slots.some((s) => s.available)

/** The first day after `from` that still has a free slot. */
export function nextFreeDay(days: SlotDay[], from: string): SlotDay | undefined {
  return days.find((d) => d.key > from && dayHasFreeSlot(d))
}

/** "13:00" in a zone, 24-hour, regardless of device locale. */
export function formatSlotTime(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso))
  const g = (t: string) => parts.find((p) => p.type === t)?.value || ""
  return `${g("hour")}:${g("minute")}`
}

/** UTC offset of a zone at an instant, in minutes (east is positive). */
export function zoneOffsetMinutes(at: Date, timeZone: string): number {
  const p = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at)
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value)
  return Math.round((Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - Math.floor(at.getTime() / 1000) * 1000) / 60000)
}

/** True when the point and the phone are on different clocks at that instant. */
export function zonesDiffer(a: string, b: string, at: Date): boolean {
  if (!a || !b || a === b) return false
  try {
    return zoneOffsetMinutes(at, a) !== zoneOffsetMinutes(at, b)
  } catch {
    return false
  }
}

/** Where to look the address up. A plain link: no map SDK, no key. */
export function mapsUrl(address: string): string {
  return `https://yandex.ru/maps/?text=${encodeURIComponent(address.trim())}`
}

/** The seller's tracking link, only when it is https. Anything else is not shown as a link. */
export function safeTrackingUrl(url?: string | null): string | null {
  const v = (url || "").trim()
  if (!v) return null
  try {
    const u = new URL(v)
    return u.protocol === "https:" ? u.toString() : null
  } catch {
    return null
  }
}

/** Hours each window covers, as labels. The window is a request, not a promise. */
export const DELIVERY_WINDOW_HOURS: Record<DeliveryWindow, string> = {
  any: "9:00–21:00",
  morning: "9:00–12:00",
  afternoon: "12:00–17:00",
  evening: "17:00–21:00",
}

/** What the buyer must do before Continue is allowed, for the pickup and delivery-request branches. */
export function pickupNeedsSlot(q: { fulfillmentMode: FulfillmentMode; pickupPoints?: { id: string; slotsRequired: boolean }[]; pickupPointId?: string }): boolean {
  if (q.fulfillmentMode !== "pickup") return false
  const point = q.pickupPoints?.find((p) => p.id === q.pickupPointId)
  return !!point?.slotsRequired
}

/** Error codes that mean the chosen time is gone: the slot list should be fetched again and the choice cleared. */
export const SLOT_ERROR_CODES = ["SLOT_FULL", "SLOT_UNAVAILABLE", "SLOT_REQUIRED"] as const
export const isSlotError = (code: string): boolean => (SLOT_ERROR_CODES as readonly string[]).includes(code)
/** The chosen point is gone (switched off or removed). */
export const isPointError = (code: string): boolean => code === "PICKUP_UNAVAILABLE" || code === "PICKUP_POINT_INACTIVE"

export type PickupStage = "preparing" | "ready" | "collected" | "not_collected"
export type DeliveryRequestStage = "waiting" | "arranged" | "delivered"

type OrderBits = {
  fulfillment_mode?: string
  fulfillment_state: string
  events?: { kind: string; created_at: string }[]
  pickup_slot_end?: string | null
  delivery?: DeliveryArrangement | null
}

const hasEvent = (o: OrderBits, ...kinds: string[]) => (o.events || []).some((e) => kinds.includes(e.kind))

/** A pickup counts as not collected this long after its slot ended. The API, Office and the seller portal use the same number. */
export const NOT_COLLECTED_GRACE_MINUTES = 120

/** Where a pickup order stands. "Ready" is an event, not a fulfilment state; "not collected" is an open order whose slot ended over the grace period ago. */
export function pickupStage(o: OrderBits, now: number = Date.now()): PickupStage | null {
  if (o.fulfillment_mode !== "pickup") return null
  const f = o.fulfillment_state
  if (f === "fulfilled") return "collected"
  if (!["accepted", "in_progress"].includes(f)) return null
  const ready = hasEvent(o, "ready")
  const end = o.pickup_slot_end ? new Date(o.pickup_slot_end).getTime() : NaN
  if (Number.isFinite(end) && end + NOT_COLLECTED_GRACE_MINUTES * 60000 < now) return "not_collected"
  return ready ? "ready" : "preparing"
}

/** Where a delivery request stands: waiting for the seller to arrange it, arranged, or delivered. */
export function deliveryRequestStage(o: OrderBits): DeliveryRequestStage | null {
  if (o.fulfillment_mode !== "delivery_request") return null
  const f = o.fulfillment_state
  if (f === "fulfilled") return "delivered"
  if (!["accepted", "in_progress"].includes(f)) return null
  return o.delivery || hasEvent(o, "delivery_arranged") ? "arranged" : "waiting"
}

export type DeliveryStage = "preparing" | "out" | "delivered"
/** Where an order the store delivers itself stands: being prepared, out for delivery (an event the seller sets), or delivered. */
export function deliveryStage(o: OrderBits): DeliveryStage | null {
  if (o.fulfillment_mode !== "delivery") return null
  const f = o.fulfillment_state
  if (f === "fulfilled") return "delivered"
  if (!["accepted", "in_progress"].includes(f)) return null
  return hasEvent(o, "out_for_delivery") ? "out" : "preparing"
}

/** What a store card should say about getting an order. Stores with zones keep the zone line. */
export type StoreFulfilmentKind = "unknown" | "zones" | "request" | "request_pickup" | "pickup_only"
export function storeFulfilmentKind(v: { delivery_zone_count?: number | null; delivery_requests?: boolean | null; pickup_point_count?: number | null } | null | undefined): StoreFulfilmentKind {
  if (!v || v.delivery_zone_count == null) return "unknown"
  if (v.delivery_zone_count > 0) return "zones"
  if (v.delivery_requests) return (v.pickup_point_count ?? 0) > 0 ? "request_pickup" : "request"
  return "pickup_only"
}
