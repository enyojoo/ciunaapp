// Shared by the Office orders list, the exceptions view, merchant pickup points and the Logistics analytics tab.
// Labels stay in English here and are translated where they are rendered (see lib/i18n/GUIDE.md).

import { t, tn, intlLocale } from "@/lib/i18n"

export const MODE_LABEL: Record<string, string> = {
  pickup: "Pickup",
  delivery_request: "Delivery request",
  delivery: "Zone delivery",
  digital: "Digital",
}
export const modeLabel = (mode?: string | null) => (mode ? t(MODE_LABEL[mode] || mode.replace(/_/g, " ")) : "-")

export type ExceptionKind = "delivery_not_arranged" | "not_collected" | "slot_conflict"
export const EXCEPTION_LABEL: Record<ExceptionKind, string> = {
  delivery_not_arranged: "Delivery not arranged",
  not_collected: "Not collected",
  slot_conflict: "Slot conflict",
}

export interface LogisticsException { orderId: string; publicId: string; kind: ExceptionKind; since: string; merchantId: string; title: string }
export interface LogisticsStats {
  orders: { pickup: number; deliveryRequest: number; zoneDelivery: number }
  collected: number
  notCollected: number
  deliveryRequestsArranged: number
  deliveryRequestsWaiting: number
  medianMinutesToArranged: number | null
  /** Buyers who opened checkout with each way of receiving, against buyers who placed an order with it. Approximate. */
  checkout: Record<"pickup" | "deliveryRequest" | "zoneDelivery", { started: number; placed: number }>
}
export interface LogisticsData {
  exceptions: LogisticsException[]
  stats: LogisticsStats | null
  nudgeAfterHours: number
  notCollectedGraceMinutes: number
}

/** The API answer, with every field defaulted so a partial answer never breaks the page. */
export function normalizeLogistics(raw: any): LogisticsData {
  const s = raw?.stats
  return {
    exceptions: Array.isArray(raw?.exceptions) ? raw.exceptions : [],
    stats: s
      ? {
          orders: { pickup: Number(s.orders?.pickup ?? 0), deliveryRequest: Number(s.orders?.deliveryRequest ?? 0), zoneDelivery: Number(s.orders?.zoneDelivery ?? 0) },
          collected: Number(s.collected ?? 0),
          notCollected: Number(s.notCollected ?? 0),
          deliveryRequestsArranged: Number(s.deliveryRequestsArranged ?? 0),
          deliveryRequestsWaiting: Number(s.deliveryRequestsWaiting ?? 0),
          medianMinutesToArranged: s.medianMinutesToArranged == null ? null : Number(s.medianMinutesToArranged),
          checkout: {
            pickup: { started: Number(s.checkout?.pickup?.started ?? 0), placed: Number(s.checkout?.pickup?.placed ?? 0) },
            deliveryRequest: { started: Number(s.checkout?.deliveryRequest?.started ?? 0), placed: Number(s.checkout?.deliveryRequest?.placed ?? 0) },
            zoneDelivery: { started: Number(s.checkout?.zoneDelivery?.started ?? 0), placed: Number(s.checkout?.zoneDelivery?.placed ?? 0) },
          },
        }
      : null,
    nudgeAfterHours: Number(raw?.nudgeAfterHours ?? 3),
    notCollectedGraceMinutes: Number(raw?.notCollectedGraceMinutes ?? 120),
  }
}

/** "3 h 20 min" style age since an ISO time. */
export function ageText(iso: string, now = Date.now()): string {
  const at = Date.parse(iso)
  if (Number.isNaN(at)) return "-"
  const m = Math.max(0, Math.floor((now - at) / 60000))
  if (m < 60) return t("{m} min", { m })
  const h = Math.floor(m / 60)
  if (h < 48) return t("{h} h {m} min", { h, m: m % 60 })
  const days = Math.floor(h / 24)
  return tn(days, "{n} days", "{n} days")
}

/** Zone label for a time zone: MSK for Moscow, else the short name the browser gives. */
export function zoneLabel(timeZone: string, at: Date = new Date()): string {
  if (timeZone === "Europe/Moscow") return t("MSK")
  try {
    return new Intl.DateTimeFormat(intlLocale("en-GB"), { timeZone, timeZoneName: "short" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value || timeZone
  } catch {
    return timeZone
  }
}

/** Slot day and time in the point's own zone: { day: "Mon 17 Nov", time: "12:30 to 13:00", zone: "MSK" }. */
export function slotText(startIso?: string | null, endIso?: string | null, timeZone?: string | null) {
  if (!startIso) return null
  const start = new Date(startIso)
  if (Number.isNaN(start.getTime())) return null
  const tz = timeZone || "Europe/Moscow"
  try {
    const day = new Intl.DateTimeFormat(intlLocale("en-GB"), { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(start)
    const hm = (d: Date) => new Intl.DateTimeFormat(intlLocale("en-GB"), { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d)
    const end = endIso ? new Date(endIso) : null
    return { day, time: end && !Number.isNaN(end.getTime()) ? t("{start} to {end}", { start: hm(start), end: hm(end) }) : hm(start), zone: zoneLabel(tz, start) }
  } catch {
    return null
  }
}

/** Pickup code state for Office. The code itself is never shown: only whether it was entered or skipped. */
export function pickupCodeState(order: any, events: any[]): { tone: "success" | "warning" | "muted"; text: string } | null {
  if (order?.fulfillment_mode !== "pickup") return null
  const done = events.find((e) => e.kind === "handed_over")
  if (done) {
    const d = done.details || {}
    const when = done.created_at ? new Date(done.created_at).toLocaleString(intlLocale()) : ""
    if (d.withCode === false) return { tone: "warning", text: `${d.reason ? t("Handed over without the code: {reason}", { reason: d.reason }) : t("Handed over without the code")}${when ? ` · ${when}` : ""}` }
    return { tone: "success", text: `${t("Code entered by the seller")}${when ? ` · ${when}` : ""}` }
  }
  if (!order.pickup_code) return { tone: "muted", text: t("No code (order placed before codes existed)") }
  return { tone: "muted", text: t("Waiting for hand-over. The buyer has the code.") }
}

/** Buyers who opened checkout with an option but did not place an order with it. Never negative: one buyer can place an order and abandon another. */
export const checkoutDrop = (c: { started: number; placed: number }) => Math.max(0, c.started - c.placed)
