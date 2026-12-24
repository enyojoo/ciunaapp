"use client"
import * as React from "react"
import Link from "next/link"
import { formatMoneyDisplay } from "@ciuna/shared"
import { ArrowLeft, ArrowRight, Button, Chip as FilterChip, StatusBadge, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { RecordLink, TableRow, TableShell, td, th } from "@/components/record-table"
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

/** Phone agenda (rows open the sheet). Requests sit under "Needs reply" with Accept and Decline on the row; the other tabs group by day. */
export function Agenda({ scope, items, busyId, now, onAccept, onOpen, onDecline }: { scope: AgendaScope; items: Booking[]; busyId: string | null; now: Date; onAccept: (b: Booking) => void; onOpen: (id: string) => void; onDecline: (id: string) => void }) {
  const { t, locale } = useT()
  const loc = intlLocale(locale)
  const mine = browserTimeZone()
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
              onClick={() => onOpen(b.id)}
              title={b.slot ? `${formatDayShort(b.slot.start, z, loc)} · ${hm(b.slot.start, z, loc)} · ${name(b)}` : name(b)}
              meta={<>{service(b)}<BookingTime slot={b.slot} timeOnly /></>}
            >
              <Notes b={b} loc={loc} />
              {canAccept ? (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => onAccept(b)} busy={busyId === b.id}>{t("expert.bookings.accept")}</Button>
                  <Button size="sm" variant="danger-quiet" onClick={() => onDecline(b.id)}>{t("expert.detail.reject")}</Button>
                </div>
              ) : canComplete ? <div className="flex gap-2"><Button size="sm" onClick={() => onOpen(b.id)}>{t("expert.bookings.complete")}</Button></div> : null}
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
        onClick={() => onOpen(b.id)}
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
      <span className="block min-w-0 break-words text-sm font-semibold leading-5 text-ink">{mode === "day" && requested ? t("expert.cal.requested", { name }) : name}</span>
      <span className="block min-w-0 break-words text-[13px] font-medium leading-[18px] text-ink-2">{mode === "week" && requested ? t("expert.cal.requestedShort") : service}</span>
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
        <p className="min-w-0 break-words text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2" aria-live="polite">{label}</p>
        <button type="button" className={nav} aria-label={t("expert.cal.next")} onClick={() => onDay(addDaysISO(dayKey, step))}><ArrowRight className="size-4" aria-hidden /></button>
        {(view === "day" ? dayKey !== today : weekStart(dayKey) !== weekStart(today)) ? <FilterChip onClick={() => onDay(today)} className="ml-auto">{t("expert.cal.today")}</FilterChip> : null}
      </div>
      {body}
    </div>
  )
}

/** Past sessions from 768px: a full-width table; a row opens the session in the sheet. */
export function PastTable({ items, now, onOpen }: { items: Booking[]; now: Date; onOpen: (id: string) => void }) {
  const { t, locale } = useT()
  const loc = intlLocale(locale)
  const sorted = [...items].sort((a, b) => (b.slot?.start ?? "").localeCompare(a.slot?.start ?? ""))
  return (
    <TableShell label={t("expert.bookings.tab.past")}>
      <thead>
        <tr>
          <th scope="col" className={th}>{t("expert.bookings.col.when")}</th>
          <th scope="col" className={th}>{t("expert.bookings.customer")}</th>
          <th scope="col" className={cn(th, "hidden lg:table-cell")}>{t("expert.services.col.service")}</th>
          <th scope="col" className={cn(th, "text-right")}>{t("expert.services.col.price")}</th>
          <th scope="col" className={th}>{t("expert.services.col.status")}</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((b) => {
          const z = slotZone(b)
          const canComplete = b.actions.includes("fulfill") && sessionEnded(b.slot?.end, now)
          return (
            <TableRow key={b.id} onOpen={() => onOpen(b.id)}>
              <td className={cn(td, "whitespace-nowrap tabular-nums")}>{b.slot ? `${formatDayShort(b.slot.start, z, loc)} · ${hm(b.slot.start, z, loc)}` : t("expert.bookings.no_slot")}</td>
              <td className={cn(td, "w-full")}><RecordLink href={`/bookings/${b.id}`} onOpen={() => onOpen(b.id)}>{b.customerName ?? t("expert.bookings.customer")}</RecordLink></td>
              <td className={cn(td, "hidden min-w-40 text-ink-2 xl:whitespace-nowrap lg:table-cell")}>{b.serviceTitle ?? t("expert.bookings.session")}</td>
              <td className={cn(td, "whitespace-nowrap text-right tabular-nums")}>{price(b)}</td>
              <td className={cn(td, "whitespace-nowrap")}>{canComplete ? <span className="font-semibold text-primary-text">{t("expert.bookings.complete")}</span> : <StatusBadge status={b.status} label={bookingStatusLabel(t, b)} />}</td>
            </TableRow>
          )
        })}
      </tbody>
    </TableShell>
  )
}
