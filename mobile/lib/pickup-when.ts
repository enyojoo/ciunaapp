import { dateKeyInZone, formatSlotTime } from "@ciuna/shared"

type TFn = (key: string, opts?: Record<string, unknown>) => string

/** "today 13:00", "tomorrow 13:00" or "Fri 11:00": a pickup time in the point's zone, short enough for a button. */
export function pickupWhen(start: string, timeZone: string, locale: string, t: TFn): string {
  const time = formatSlotTime(start, timeZone)
  const key = dateKeyInZone(start, timeZone)
  if (key === dateKeyInZone(Date.now(), timeZone)) return t("marketplace.slots.whenToday", { time, defaultValue: "today {{time}}" })
  if (key === dateKeyInZone(Date.now() + 86400000, timeZone)) return t("marketplace.slots.whenTomorrow", { time, defaultValue: "tomorrow {{time}}" })
  const day = new Date(start).toLocaleDateString(locale, { weekday: "short", timeZone })
  return t("marketplace.slots.whenDay", { day, time, defaultValue: "{{day}} {{time}}" })
}

/** "Today, Oct 16 · 13:00–13:30" in the point's zone (24-hour). */
export function pickupSlotLine(start: string, end: string | null | undefined, timeZone: string, locale: string, t: TFn): string {
  const day = new Date(start).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone })
  const isToday = dateKeyInZone(start, timeZone) === dateKeyInZone(Date.now(), timeZone)
  const range = formatSlotTime(start, timeZone) + (end ? "–" + formatSlotTime(end, timeZone) : "")
  return `${isToday ? t("marketplace.slots.todayWord", { defaultValue: "Today" }) + ", " : ""}${day} · ${range}`
}
