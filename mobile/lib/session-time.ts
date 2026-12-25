/** Session times for expert bookings: always in the buyer's own zone, as the time picker shows them. */

/** UTC is what an unset expert zone falls back to, so it is not worth naming; a zone with the same offset as the phone adds nothing. */
export function showExpertZone(zone: string | null | undefined, at: Date): zone is string {
  if (!zone || zone === "UTC" || zone === "Etc/UTC") return false
  try {
    const offset = (tz?: string) => new Intl.DateTimeFormat("en", { timeZoneName: "longOffset", ...(tz ? { timeZone: tz } : {}) }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value
    return offset(zone) !== offset()
  } catch {
    return false
  }
}

/** Short zone name ("MSK", "GMT+3"). Without `timeZone` it is the device's. */
export function zoneName(locale: string, at: Date, timeZone?: string): string {
  try {
    const part = new Intl.DateTimeFormat(locale, { timeZoneName: "short", ...(timeZone ? { timeZone } : {}) })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")
    return part?.value || Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return ""
  }
}

const range = (start: Date, end: Date | null, locale: string, timeZone?: string) => {
  const f = (d: Date) => d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", ...(timeZone ? { timeZone } : {}) })
  return end ? `${f(start)} – ${f(end)}` : f(start)
}

/** `day` "Sat, Dec 26", `time` "10:00 AM – 11:00 AM" and, only when the expert is in another zone, `theirs` for them. */
export function sessionWhen(slot: { start: string; end?: string; timezone?: string }, locale: string): { day: string; time: string; zone: string; theirs: { time: string; zone: string } | null } | null {
  const start = new Date(slot.start)
  if (Number.isNaN(start.getTime())) return null
  const end = slot.end && !Number.isNaN(Date.parse(slot.end)) ? new Date(slot.end) : null
  const zone = slot.timezone
  return {
    day: start.toLocaleDateString(locale, { weekday: "short", month: "short", day: "numeric" }),
    time: range(start, end, locale),
    zone: zoneName(locale, start),
    theirs: showExpertZone(zone, start) ? { time: range(start, end, locale, zone), zone: zoneName(locale, start, zone) } : null,
  }
}
