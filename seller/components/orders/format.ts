import { enUS, ru, fr, es, zhCN, pt } from "date-fns/locale"
import type { Locale as DateLocale } from "date-fns"
import { NOT_COLLECTED_GRACE_MINUTES, orderLadder, type Ladder } from "@ciuna/shared"

export interface SellerOrderItem { id: string; title: string; quantity: number; unitPrice: number }
export interface OrderDispute { status: "open" | "under_review" | "resolved" | "rejected" | string; reason: string; createdAt: string }
export interface SellerOrder {
  id: string
  publicId: string
  line: string
  status: "new" | "accepted" | "preparing" | "completed" | "cancelled"
  paymentState: string
  fulfillmentMode: "delivery" | "pickup" | "delivery_request" | "digital" | "online_appointment" | "in_person_appointment" | string
  createdAt: string
  dueAt: string | null
  overdue: boolean
  title?: string
  items: SellerOrderItem[]
  totals: { currency: string; subtotal: number; deliveryFee: number } | null
  /** Gross, Ciuna fee and what the seller earns. `estimated` until the order is accepted. Null when the fee could not be resolved. */
  earnings?: { currency: string | null; gross: number; fee: number; net: number; percent: number | null; estimated: boolean } | null
  customer: { name: string | null; phone: string | null; email: string | null }
  delivery: { address: string | null; pickupLocation: string | null; pickupHours: string | null }
  note: string | null
  slot: { start: string; end?: string; timezone?: string } | null
  digitalContent: string | null
  actions: Array<"accept" | "start" | "fulfill" | "reject" | "ready" | "handover" | "arrange_delivery" | "out_for_delivery">
  /** Own delivery: when the seller marked the order out for delivery. */
  outForDeliveryAt?: string | null
  /** Pickup orders only. The pickup code is never sent to the seller; `codeRequired` says whether to ask for it. */
  pickup?: PickupInfo | null
  /** Delivery-request orders only. */
  deliveryRequest?: DeliveryRequestInfo | null
  exception: string | null
  /** The latest customer dispute; only on the single-order response. */
  dispute?: OrderDispute | null
  /** Shown on a rejected card when the list payload carries it; the card degrades to no line when absent. */
  rejectReason?: string | null
}
export interface PickupInfo { pointName: string | null; address: string | null; slot: { start: string; end: string | null; timezone: string | null } | null; codeRequired: boolean; readyAt: string | null }
export interface DeliveryArrangement { carrier: string; feeAmount: number | null; feeCurrency: string | null; etaText: string | null; trackingUrl: string | null; trackingRef: string | null; note: string | null; arrangedAt: string | null; updatedAt: string | null }
export interface DeliveryRequestInfo { window: "any" | "morning" | "afternoon" | "evening" | string; note: string | null; arrangement: DeliveryArrangement | null }
export interface SellerOrderEvent { id: string; kind: string; created_at: string; message: string | null }
export type OrderTab = "new" | "active" | "done" | "cancelled"

const DATE_LOCALES: Record<string, DateLocale> = { en: enUS, ru, fr, es, zh: zhCN, pt }
export const dateLocale = (locale: string): DateLocale => DATE_LOCALES[locale] ?? enUS

export const STATUS_LABEL_KEY: Record<SellerOrder["status"], string> = {
  new: "orders.status.new",
  accepted: "orders.status.accepted",
  preparing: "orders.status.preparing",
  completed: "orders.status.completed",
  cancelled: "orders.status.cancelled",
}

/** Status label key: a mart packs an order where a kitchen prepares it. */
export const statusLabelKey = (o: Pick<SellerOrder, "status" | "line">): string => (o.status === "preparing" && o.line === "mart" ? "orders.status.packing" : STATUS_LABEL_KEY[o.status])

/** "2 × Jollof rice, +1 more" */
export function itemsSummary(items: SellerOrderItem[], t: (k: string, v?: Record<string, string | number>) => string): string {
  if (!items.length) return ""
  const first = `${items[0].quantity} × ${items[0].title}`
  const more = items.length - 1
  return more > 0 ? `${first}, ${t("orders.moreItems", { count: more })}` : first
}

/** "Plov ×2, Samsa ×1" (design card meta); more than two lines end with "+N more". */
export function itemsLine(items: SellerOrderItem[], t: (k: string, v?: Record<string, number>) => string): string {
  const head = items.slice(0, 2).map((i) => `${i.title} ×${i.quantity}`).join(", ")
  const more = items.length - 2
  return more > 0 ? `${head}, ${t("orders.moreItems", { count: more })}` : head
}

export function orderTotal(o: Pick<SellerOrder, "totals">): number {
  return o.totals ? Number(o.totals.subtotal || 0) + Number(o.totals.deliveryFee || 0) : 0
}

/** Icon-free kind used for the chip label: delivery | deliveryRequest | pickup | digital | booking. */
export function fulfilmentKind(mode: string): "delivery" | "deliveryRequest" | "pickup" | "digital" | "booking" {
  if (mode === "pickup") return "pickup"
  if (mode === "delivery_request") return "deliveryRequest"
  if (mode === "digital") return "digital"
  if (mode === "online_appointment" || mode === "in_person_appointment") return "booking"
  return "delivery"
}

/** Whole minutes until due; negative when overdue. */
export function minutesUntil(dueAt: string, now = Date.now()): number {
  return Math.floor((new Date(dueAt).getTime() - now) / 60_000)
}

/** "1 h 5 min" / "12 min" style parts; the caller formats with i18n. */
export function splitDuration(totalMinutes: number): { hours: number; minutes: number } {
  const abs = Math.abs(totalMinutes)
  return { hours: Math.floor(abs / 60), minutes: abs % 60 }
}


const isLive = (o: Pick<SellerOrder, "status">) => o.status === "accepted" || o.status === "preparing"

/** A live pickup order whose slot ended more than the grace period ago and was not handed over. Amber, never red. */
export function isNotCollected(o: Pick<SellerOrder, "status" | "pickup">, now = Date.now()): boolean {
  const end = o.pickup?.slot?.end ?? o.pickup?.slot?.start
  return !!o.pickup && isLive(o) && !!end && now > new Date(end).getTime() + NOT_COLLECTED_GRACE_MINUTES * 60_000
}

export const isArranged = (o: Pick<SellerOrder, "deliveryRequest">) => !!o.deliveryRequest?.arrangement

export type CardAction = "accept" | "start" | "ready" | "out" | "handover" | "arrange" | "deliver" | "deliverOwn"

/** Where the order stands on the ladder (see orderLadder in @ciuna/shared): its board column and its one main button. */
export function ladderOf(o: Pick<SellerOrder, "status" | "actions" | "fulfillmentMode" | "pickup" | "deliveryRequest" | "outForDeliveryAt">, now = Date.now()): Ladder {
  const ready = !!o.pickup?.readyAt || !!o.outForDeliveryAt || !!o.deliveryRequest?.arrangement
  return orderLadder({ mode: o.fulfillmentMode, status: o.status, actions: o.actions, ready, notCollected: isNotCollected(o, now) })
}

/** Primary action shown on a list card, only if the API allows it. One per card; Reject and anything that needs a note live in the detail. */
export function primaryCardAction(o: Pick<SellerOrder, "status" | "actions" | "fulfillmentMode" | "pickup" | "deliveryRequest" | "outForDeliveryAt">, now = Date.now()): CardAction | null {
  switch (ladderOf(o, now).primary) {
    case "accept": return "accept"
    case "start": return "start"
    case "ready": return "ready"
    case "out_for_delivery": return "out"
    case "handover": return "handover"
    case "arrange_delivery": return "arrange"
    case "deliver": return o.deliveryRequest ? "deliver" : "deliverOwn"
    default: return null
  }
}

/** Opens the maps app on the address text. No Maps API, key or licence (decision D8). */
export const mapsUrl = (address: string) => `https://yandex.com/maps/?text=${encodeURIComponent(address)}`

/** "Today" and "Tomorrow" are words; any other day is a short date. All in the zone the slot belongs to. */
export function dayLabel(iso: string, tz: string | null | undefined, locale: string, t: (k: string) => string, now = Date.now()): string {
  const zone = tz || undefined
  const key = (ms: number) => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(ms) } catch { return new Intl.DateTimeFormat("en-CA").format(ms) } }
  const day = key(new Date(iso).getTime())
  if (day === key(now)) return t("orders.day.today")
  if (day === key(now + 86_400_000)) return t("orders.day.tomorrow")
  try { return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: zone }).format(new Date(iso)) } catch { return day }
}

export function clockTime(iso: string, tz: string | null | undefined, locale: string): string {
  try { return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz || undefined }).format(new Date(iso)) } catch { return iso.slice(11, 16) }
}

/** "Today 13:00 to 13:30" in the slot's own zone. */
export function slotRange(slot: { start: string; end: string | null; timezone: string | null }, locale: string, t: (k: string, v?: Record<string, string | number>) => string, now = Date.now()): string {
  const day = dayLabel(slot.start, slot.timezone, locale, t, now)
  const start = clockTime(slot.start, slot.timezone, locale)
  return slot.end ? t("orders.slot.range", { day, start, end: clockTime(slot.end, slot.timezone, locale) }) : `${day} ${start}`
}
