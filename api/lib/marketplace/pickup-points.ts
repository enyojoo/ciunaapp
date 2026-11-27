import type { PickupPointInfo } from "@ciuna/shared"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { isValidTimeZone, normalizeSchedule, type Schedule } from "@/lib/merchant/hours"
import { describeSchedule, hasSlots, type SlotSettings } from "./pickup-slots"

/** A row of `vendor_pickup_points`. */
export type PickupPointRow = {
  id: string
  vendor_id: string
  name: string
  address: string
  note: string | null
  hours_text: string | null
  schedule: Schedule | null
  time_zone: string
  slot_minutes: number
  prep_minutes: number
  days_ahead: number
  capacity: number
  active: boolean
  sort: number
  updated_at?: string
}
export const POINT_COLUMNS = "id, vendor_id, name, address, note, hours_text, schedule, time_zone, slot_minutes, prep_minutes, days_ahead, capacity, active, sort, updated_at"
export const SLOT_LENGTHS = [15, 30, 60]

export const toSlotSettings = (p: PickupPointRow): SlotSettings => ({
  schedule: p.schedule || {},
  timeZone: p.time_zone,
  slotMinutes: p.slot_minutes,
  prepMinutes: p.prep_minutes,
  daysAhead: p.days_ahead,
  capacity: p.capacity,
})

/** What the buyer sees: one line of hours (the seller's text, else the weekly hours written out). */
export function toPointInfo(p: PickupPointRow): PickupPointInfo {
  const schedule = p.schedule || {}
  const hoursText = (p.hours_text || "").trim() || describeSchedule(schedule)
  return {
    id: p.id,
    name: p.name,
    address: p.address,
    ...(p.note ? { note: p.note } : {}),
    ...(hoursText ? { hoursText } : {}),
    slotsRequired: hasSlots(schedule),
    timeZone: p.time_zone,
  }
}

/** Seller-facing shape: everything the editor needs, in camelCase. `openOrders` is how many paid orders still to be handed over use the point. */
export function toSellerPoint(p: PickupPointRow, openOrders = 0) {
  return {
    openOrders,
    id: p.id,
    name: p.name,
    address: p.address,
    note: p.note,
    hoursText: p.hours_text,
    schedule: p.schedule || {},
    timeZone: p.time_zone,
    slotMinutes: p.slot_minutes,
    prepMinutes: p.prep_minutes,
    daysAhead: p.days_ahead,
    capacity: p.capacity,
    active: p.active,
    sort: p.sort,
    slotsEnabled: hasSlots(p.schedule || {}),
  }
}

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max)

/**
 * Validates a seller's input for a pickup point. A create needs a name and an address; an update only checks the fields sent.
 * Throws MerchantError codes the seller app can show.
 */
export function cleanPointInput(body: Record<string, any>, opts: { create: boolean; defaultTimeZone: string }): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k)
  if (opts.create || has("name")) {
    const name = text(body.name, 80)
    assert(name.length >= 1, "POINT_NAME_REQUIRED", 422)
    out.name = name
  }
  if (opts.create || has("address")) {
    const address = text(body.address, 300)
    assert(address.length >= 3, "POINT_ADDRESS_REQUIRED", 422)
    out.address = address
  }
  if (has("note")) out.note = text(body.note, 500) || null
  if (has("hoursText")) out.hours_text = text(body.hoursText, 200) || null
  if (has("schedule")) out.schedule = normalizeSchedule(body.schedule)
  if (opts.create || has("timeZone")) {
    const tz = has("timeZone") ? body.timeZone : opts.defaultTimeZone
    assert(isValidTimeZone(tz), "POINT_TIMEZONE_INVALID", 422)
    out.time_zone = tz
  }
  const int = (key: string, column: string, min: number, max: number, code: string) => {
    if (!has(key)) return
    const n = Number(body[key])
    assert(Number.isInteger(n) && n >= min && n <= max, code, 422)
    out[column] = n
  }
  if (has("slotMinutes")) {
    const n = Number(body.slotMinutes)
    assert(SLOT_LENGTHS.includes(n), "POINT_SLOT_INVALID", 422)
    out.slot_minutes = n
  }
  int("prepMinutes", "prep_minutes", 0, 1440, "POINT_PREP_INVALID")
  int("daysAhead", "days_ahead", 1, 14, "POINT_DAYS_INVALID")
  int("capacity", "capacity", 1, 50, "POINT_CAPACITY_INVALID")
  int("sort", "sort", 0, 1000, "POINT_SORT_INVALID")
  if (has("active")) {
    assert(typeof body.active === "boolean", "POINT_ACTIVE_INVALID", 422)
    out.active = body.active
  }
  return out
}

/** Active points of a store, in the order the seller set. */
export async function loadActivePoints(vendorId: string): Promise<PickupPointRow[]> {
  const { data, error } = await createServerClient()
    .from("vendor_pickup_points")
    .select(POINT_COLUMNS)
    .eq("vendor_id", vendorId)
    .eq("active", true)
    .order("sort")
    .order("created_at")
  check(error)
  return (data || []) as unknown as PickupPointRow[]
}

/**
 * How many orders hold each slot of a point: paid or being paid, or unpaid and still inside their payment time.
 * Mirrors the count in `marketplace_create_order`, which is the check that counts. Keys are ISO strings in UTC.
 */
export async function bookedBySlot(pointId: string, fromIso: string, toIso: string, now = Date.now()): Promise<Map<string, number>> {
  const { data, error } = await createServerClient()
    .from("marketplace_orders")
    .select("pickup_slot_start, payment_state, payment_deadline")
    .eq("pickup_point_id", pointId)
    .neq("fulfillment_state", "cancelled")
    .gte("pickup_slot_start", fromIso)
    .lte("pickup_slot_start", toIso)
  check(error)
  const counts = new Map<string, number>()
  for (const o of (data || []) as { pickup_slot_start: string; payment_state: string; payment_deadline: string }[]) {
    if (!holdsSlot(o, now)) continue
    const key = new Date(o.pickup_slot_start).toISOString()
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  return counts
}

export function holdsSlot(o: { payment_state: string; payment_deadline: string }, now: number): boolean {
  if (["paid", "processing", "refund_pending"].includes(o.payment_state)) return true
  return o.payment_state === "awaiting_payment" && Date.parse(o.payment_deadline) > now
}

/** Paid orders that still have to be handed over, per pickup point. A failed lookup gives no counts rather than failing the screen. */
export async function openOrderCounts(pointIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  if (!pointIds.length) return counts
  const { data, error } = await createServerClient()
    .from("marketplace_orders")
    .select("pickup_point_id")
    .in("pickup_point_id", pointIds)
    .eq("payment_state", "paid")
    .in("fulfillment_state", ["awaiting_acceptance", "accepted", "in_progress"])
  if (error) return counts
  for (const r of (data || []) as { pickup_point_id: string }[]) counts.set(r.pickup_point_id, (counts.get(r.pickup_point_id) ?? 0) + 1)
  return counts
}
