"use client"
import * as React from "react"
import Link from "next/link"
import { formatMoneyDisplay } from "@ciuna/shared"
import { ArrowLeft, ArrowRight, Button, Chip as FilterChip, StatusBadge, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { BookingTime } from "./booking-time"
import { Group, Row, shortName } from "./ds"
import { addDaysISO, browserTimeZone, dateKeyInZone, formatDateInZone, formatDayShort, formatInZone, groupByDate, sessionEnded, zoneAbbr } from "./logic"
import { Chip, bookingStatusLabel, intlLocale, type Booking } from "./shared"

export type AgendaScope = "requests" | "upcoming" | "past"

/** Clock time only ("10:00") in a zone. */
function hm(iso: string, zone: string, loc: string) {
  return formatDateInZone(iso, zone, loc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
}
const slotZone = (b: Booking) => b.slot?.timezone || browserTimeZone()
const price = (b: Booking) => (b.totals ? formatMoneyDisplay(b.totals.subtotal, b.totals.currency) : null)
const net = (b: Booking) => (b.earnings && b.status !== "cancelled" ? formatMoneyDisplay(b.earnings.net, b.earnings.currency ?? b.totals?.currency ?? "RUB") : null)

/** Overdue, respond-by and needs-attention notes under a request. */
function Notes({ b, loc }: { b: Booking; loc: string }) {
  const { t } = useT()
  if (!b.overdue && !(b.status === "new" && b.dueAt) && !b.exception) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {b.overdue ? <Chip tone="warning">{t("expert.bookings.overdue")}</Chip> : b.status === "new" && b.dueAt ? <span className="text-[13px] font-medium text-ink-2">{t("expert.bookings.respond_by", { time: formatInZone(b.dueAt, slotZone(b), loc) })}</span> : null}
      {b.exception ? <Chip tone="warning">{t("expert.bookings.exception")}</Chip> : null}
    </div>
  )
}

/** Phone agenda. Requests sit under "Needs reply" with Accept and Decline on the row; the other tabs group by day. */
export function Agenda({ scope, items, busyId, now, onAccept }: { scope: AgendaScope; items: Booking[]; busyId: string | null; now: Date; onAccept: (b: Booking) => void }) {
  const { t, locale } = useT()
  const loc = intlLocale(locale)
  const mine = browserTimeZone()
  const link = (b: Booking) => `/bookings/${b.id}`
  const name = (b: Booking) => shortName(b.customerName, t("expert.bookings.customer"))
  const service = (b: Booking) => [b.serviceTitle ?? t("expert.bookings.session"), price(b)].filter(Boolean).join(" · ")

  if (scope === "requests") {
    return (
      <Group title={t("expert.agenda.needsReply")}>
        {items.map((b) => {
          const z = slotZone(b)
          const canAccept = b.actions.includes("accept")
          const canComplete = b.actions.includes("fulfill") && sessionEnded(b.slot?.end, now)
          return (
            <Row
              key={b.id}
              stack
              href={link(b)}
              title={b.slot ? `${formatDayShort(b.slot.start, z, loc)} · ${hm(b.slot.start, z, loc)} · ${name(b)}` : name(b)}
              meta={<>{service(b)}<BookingTime slot={b.slot} timeOnly /></>}
            >
              <Notes b={b} loc={loc} />
              {canAccept ? (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => onAccept(b)} busy={busyId === b.id}>{t("expert.bookings.accept")}</Button>
                  <Button size="sm" variant="danger-quiet" asChild><Link href={`/bookings/${b.id}?decline=1`}>{t("expert.detail.reject")}</Link></Button>
                </div>
              ) : canComplete ? <div className="flex gap-2"><Button size="sm" asChild><Link href={link(b)}>{t("expert.bookings.complete")}</Link></Button></div> : null}
            </Row>
          )
        })}
      </Group>
    )
  }

  const dated = items.filter((b) => b.slot)
  const undated = items.filter((b) => !b.slot)
  const groups = groupByDate(dated.map((b) => ({ start: b.slot!.start, b })), mine)
  if (scope === "past") groups.reverse()
  const rows = (list: Booking[]) => list.map((b) => {
    const z = slotZone(b)
    const canComplete = b.actions.includes("fulfill") && sessionEnded(b.slot?.end, now)
    return (
      <Row
        key={b.id}
        href={link(b)}
        title={b.slot ? `${hm(b.slot.start, z, loc)} · ${name(b)}` : name(b)}
        meta={<>{service(b)}<BookingTime slot={b.slot} timeOnly /></>}
        badge={canComplete ? <span className="text-[13px] font-semibold text-primary-text">{t("expert.bookings.complete")}</span> : b.status !== "accepted" ? <StatusBadge status={b.status} label={bookingStatusLabel(t, b)} /> : undefined}
      />
    )
  })
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <Group key={g.date} title={formatDayShort(g.items[0].start, mine, loc)}>
          {rows(g.items.map((i) => i.b))}
        </Group>
      ))}
      {undated.length > 0 ? <Group title={t("expert.bookings.no_slot")}>{rows(undated)}</Group> : null}
    </div>
  )
}

/* ---------- Day and week calendar (from 768px) ---------- */

export type CalView = "day" | "week"
const dayDate = (key: string) => new Date(`${key}T12:00:00Z`)
const dow = (key: string) => (dayDate(key).getUTCDay() + 6) % 7 // Monday = 0
export const weekStart = (key: string) => addDaysISO(key, -dow(key))

function Event({ b, zone, loc, mode, selected, onSelect }: { b: Booking; zone: string; loc: string; mode: CalView; selected: boolean; onSelect: () => void }) {
  const { t } = useT()
  const name = shortName(b.customerName, t("expert.bookings.customer"))
  const requested = b.status === "new"
  const time = mode === "day" ? `${hm(b.slot!.start, zone, loc)}–${hm(b.slot!.end, zone, loc)}` : hm(b.slot!.start, zone, loc)
  const service = b.serviceTitle ?? t("expert.bookings.session")
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn("w-full rounded-[14px] border px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", requested ? "bg-primary-tint" : "bg-white", selected ? "border-ink" : "border-hairline")}
    >
      <span className="block text-[13px] font-medium leading-[18px] tabular-nums text-ink-2">{time}</span>
      <span className="block truncate text-sm font-semibold leading-5 text-ink">{mode === "day" && requested ? t("expert.cal.requested", { name }) : name}</span>
      <span className="block truncate text-[13px] font-medium leading-[18px] text-ink-2">{mode === "week" && requested ? t("expert.cal.requestedShort") : service}</span>
    </button>
  )
}

export function Calendar({ events, view, dayKey, onDay, selectedId, onSelect, zone }: { events: Booking[]; view: CalView; dayKey: string; onDay: (key: string) => void; selectedId: string | null; onSelect: (b: Booking) => void; zone: string }) {
  const { t, locale } = useT()
  const loc = intlLocale(locale)
  const sorted = React.useMemo(() => events.filter((b) => b.slot).sort((a, b) => a.slot!.start.localeCompare(b.slot!.start)), [events])
  const on = (key: string) => sorted.filter((b) => dateKeyInZone(b.slot!.start, zone) === key)
  const abbr = zoneAbbr(dayDate(dayKey), zone, loc)
  const step = view === "day" ? 1 : 7
  const today = dateKeyInZone(new Date(), zone)
  const fmt = (key: string, o: Intl.DateTimeFormatOptions) => formatDateInZone(dayDate(key), "UTC", loc, o)

  let label: string
  let body: React.ReactNode
  if (view === "day") {
    label = `${formatDayShort(dayDate(dayKey), "UTC", loc, true)} · ${abbr}`
    const list = on(dayKey)
    body = list.length === 0
      ? <p className="rounded-[20px] bg-white px-4 py-6 text-center text-[15px] text-ink-2">{t("expert.cal.empty.day")}</p>
      : <div className="flex flex-col gap-2.5">{list.map((b) => <Event key={b.id} b={b} zone={zone} loc={loc} mode="day" selected={b.id === selectedId} onSelect={() => onSelect(b)} />)}</div>
  } else {
    const start = weekStart(dayKey)
    const weekend = on(addDaysISO(start, 5)).length + on(addDaysISO(start, 6)).length > 0
    const keys = Array.from({ length: weekend ? 7 : 5 }, (_, i) => addDaysISO(start, i))
    label = `${fmt(start, { day: "numeric", month: "short" })} – ${fmt(addDaysISO(start, 6), { day: "numeric", month: "short" })} · ${abbr}`
    body = (
      <div className="grid items-start gap-2" style={{ gridTemplateColumns: `repeat(${keys.length}, minmax(0, 1fr))` }}>
        {keys.map((k) => (
          <div key={k} className="flex min-w-0 flex-col gap-2">
            <p className={cn("text-xs font-semibold uppercase leading-4 tracking-[.04em]", k === today ? "text-ink" : "text-ink-2")}>{formatDayShort(dayDate(k), "UTC", loc)}</p>
            {on(k).map((b) => <Event key={b.id} b={b} zone={zone} loc={loc} mode="week" selected={b.id === selectedId} onSelect={() => onSelect(b)} />)}
          </div>
        ))}
      </div>
    )
  }

  const nav = "inline-flex size-8 items-center justify-center rounded-full bg-plate-quiet text-ink outline-none hover:bg-neutral-surface focus-visible:ring-[3px] focus-visible:ring-ring/50"
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <button type="button" className={nav} aria-label={t("expert.cal.prev")} onClick={() => onDay(addDaysISO(dayKey, -step))}><ArrowLeft className="size-4" aria-hidden /></button>
        <p className="min-w-0 truncate text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2" aria-live="polite">{label}</p>
        <button type="button" className={nav} aria-label={t("expert.cal.next")} onClick={() => onDay(addDaysISO(dayKey, step))}><ArrowRight className="size-4" aria-hidden /></button>
        {(view === "day" ? dayKey !== today : weekStart(dayKey) !== weekStart(today)) ? <FilterChip onClick={() => onDay(today)} className="ml-auto">{t("expert.cal.today")}</FilterChip> : null}
      </div>
      {body}
    </div>
  )
}

/** The selected request or session beside the calendar: who, when, price, what you earn, and the actions. */
export function RequestPanel({ b, busy, now, onAccept }: { b: Booking; busy: boolean; now: Date; onAccept: (b: Booking) => void }) {
  const { t, locale } = useT()
  const loc = intlLocale(locale)
  const zone = slotZone(b)
  const canAccept = b.actions.includes("accept")
  const canComplete = b.actions.includes("fulfill") && sessionEnded(b.slot?.end, now)
  const when = b.slot ? `${formatDayShort(b.slot.start, zone, loc)}, ${hm(b.slot.start, zone, loc)}` : ""
  const name = b.customerName ?? t("expert.bookings.customer")
  const earn = net(b)
  return (
    <aside aria-label={t("expert.cal.panel")} className="sticky top-6 flex w-[280px] flex-none flex-col gap-3 self-start rounded-[20px] border border-hairline bg-white p-5 lg:w-[320px]">
      <h3 className="text-base font-[650] leading-[22px] text-ink">{t(b.status === "new" ? "expert.cal.request" : "expert.cal.session", { when })}</h3>
      <div>
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">{name} · #{b.publicId}</p>
        <BookingTime slot={b.slot} timeOnly />
      </div>
      <Group>
        <Row title={b.serviceTitle ?? t("expert.bookings.session")} value={price(b) ?? undefined} />
        {earn ? <Row title={t("orders.earn")} value={earn} /> : null}
      </Group>
      <Notes b={b} loc={loc} />
      {canAccept ? (
        <div className="mt-auto flex gap-2 pt-1">
          <Button variant="danger-quiet" className="flex-1" asChild><Link href={`/bookings/${b.id}?decline=1`}>{t("expert.detail.reject")}</Link></Button>
          <Button className="flex-1" onClick={() => onAccept(b)} busy={busy}>{t("expert.bookings.accept")}</Button>
        </div>
      ) : canComplete ? <Button className="mt-auto" asChild><Link href={`/bookings/${b.id}`}>{t("expert.bookings.complete")}</Link></Button> : null}
      <Button variant={canAccept || canComplete ? "ghost" : "secondary"} size={canAccept || canComplete ? "sm" : "default"} className={cn(!(canAccept || canComplete) && "mt-auto")} asChild><Link href={`/bookings/${b.id}`}>{t("expert.bookings.view")}</Link></Button>
    </aside>
  )
}
