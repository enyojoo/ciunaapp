"use client"
import * as React from "react"
import Link from "next/link"
import { CalendarCheck, Clock } from "@ciuna/ui-web"
import { Banner, Button, Card, Chip as FilterChip, EmptyState, PageHeader, SidePanel, Skeleton, Tabs, useToast } from "@ciuna/ui-web"
import { RequirePermission } from "@/components/no-access"
import { api } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useT } from "@/lib/i18n"
import { useMedia } from "@/hooks/use-media"
import { Agenda, Calendar, PastTable, type CalView } from "@/components/expert/booking-views"
import { BookingDetail } from "@/components/expert/booking-detail"
import { useRecordSheet } from "@/hooks/use-record-sheet"
import { FullPageLink } from "@/components/record-table"
import { ExpertOnly, useExpertError, type Booking } from "@/components/expert/shared"
import { browserTimeZone, dateKeyInZone } from "@/components/expert/logic"

type Scope = "requests" | "upcoming" | "past"
const POLL_MS = 30_000

export default function BookingsPage() {
  return <RequirePermission permission="orders"><BookingsPageContent /></RequirePermission>
}

function BookingsPageContent() {
  return <ExpertOnly><React.Suspense fallback={null}><Bookings /></React.Suspense></ExpertOnly>
}

function Bookings() {
  const { t } = useT()
  const errText = useExpertError()
  const toast = useToast()
  // Phones: Requests, Upcoming and Past as an agenda. From 768px: a full-width Day or Week calendar, and Past as a table. A booking opens in the right-hand sheet.
  const wide = useMedia("(min-width: 768px)")
  const [tab, setTab] = React.useState<Scope>("requests")
  const [view, setView] = React.useState<CalView | "past">("day")
  const scope: Scope = wide ? (view === "past" ? "past" : "upcoming") : tab
  const fetchScope = (s: Scope) => () => api<{ bookings: Booking[]; total: number }>(`/api/merchant/expert/bookings?scope=${s}`)
  const requests = useQuery(`expert/bookings/requests`, fetchScope("requests"), { refreshMs: POLL_MS })
  const other = useQuery(scope === "requests" ? null : `expert/bookings/${scope}`, fetchScope(scope === "requests" ? "upcoming" : scope), { refreshMs: POLL_MS })
  const calendar = wide && view !== "past"
  const active = scope === "requests" ? requests : calendar ? { ...other, loading: other.loading || requests.loading, error: other.error ?? requests.error } : other
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [message, setMessage] = React.useState<string | null>(null)
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => { const id = setInterval(() => setNow(new Date()), POLL_MS); return () => clearInterval(id) }, [])
  const [dayKey, setDayKey] = React.useState<string | null>(null)
  const sheet = useRecordSheet()
  const selectedId = sheet.id
  const [declining, setDeclining] = React.useState(false)
  const openBooking = (id: string) => { setDeclining(false); sheet.open(id) }
  const decline = (id: string) => { setDeclining(true); sheet.open(id) }

  async function accept(b: Booking) {
    setBusyId(b.id)
    setMessage(null)
    try {
      await api(`/api/merchant/orders/${b.id}/actions`, { method: "POST", json: { action: "accept" } })
      invalidate("expert/")
      invalidate("orders")
      toast.show(t("expert.bookings.accepted"))
      await Promise.all([requests.reload(), scope === "requests" ? Promise.resolve() : other.reload()])
    } catch (e) {
      setMessage(errText(e))
      await requests.reload()
    } finally {
      setBusyId(null)
    }
  }

  const items = active.data?.bookings ?? []
  const requestList = requests.data?.bookings ?? []
  const count = requests.data?.total ?? requestList.length
  // The calendar shows requests and accepted sessions together; a request is in both lists once it is accepted, so de-duplicate.
  const events = React.useMemo(() => {
    const seen = new Map<string, Booking>()
    for (const b of [...(other.data?.bookings ?? []), ...requestList]) seen.set(b.id, b)
    return [...seen.values()]
  }, [other.data, requestList])
  const zone = events.find((b) => b.slot?.timezone)?.slot?.timezone || browserTimeZone()
  const firstRequest = requestList.find((b) => b.slot) ?? null
  const firstEvent = events.filter((b) => b.slot).sort((a, b) => a.slot!.start.localeCompare(b.slot!.start))[0]
  const day = dayKey ?? dateKeyInZone(firstRequest?.slot?.start ?? firstEvent?.slot?.start ?? new Date(), zone)
  const selected = [...events, ...items].find((b) => b.id === selectedId) ?? null
  const reload = () => { void requests.reload(); if (scope !== "requests") void other.reload() }

  const stateView = active.loading ? <div className="space-y-3"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>
    : active.error && !active.data ? <Banner tone="destructive" title={errText(active.error)} action={<Button size="sm" variant="secondary" onClick={reload}>{t("action.retry")}</Button>} />
    : null
  const empty = (s: Scope) => <Card><EmptyState icon={<CalendarCheck />} title={t(`expert.bookings.empty.${s}.title`)} description={t(`expert.bookings.empty.${s}.body`)} /></Card>

  return (
    <div>
      {wide ? (
        <div className="mb-5 flex items-center gap-3 pr-14">
          <h1 className="flex-none text-2xl font-bold tracking-tight text-ink">{t("expert.bookings.title")}</h1>
          <div className="ml-auto flex items-center gap-2">
            <Tabs<CalView | "past"> className="w-[260px]" value={view} onChange={(v) => { setView(v); setMessage(null) }} items={[
              { value: "day", label: t("expert.cal.day") },
              { value: "week", label: t("expert.cal.week") },
              { value: "past", label: t("expert.bookings.tab.past") },
            ]} />
            <Button variant="secondary" asChild><Link href="/availability"><Clock />{t("expert.avail.title")}</Link></Button>
          </div>
        </div>
      ) : <PageHeader title={t("expert.bookings.title")} />}
      {!wide ? (
        <div className="mb-4 flex gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={t("expert.bookings.title")}>
          {(["requests", "upcoming", "past"] as const).map((s) => (
            <FilterChip key={s} selected={tab === s} onClick={() => { setTab(s); setMessage(null) }}>
              {t(`expert.bookings.tab.${s}`)}
              {s === "requests" && count > 0 ? <span className="text-xs opacity-70">{count}</span> : null}
            </FilterChip>
          ))}
        </div>
      ) : null}
      <div className="space-y-3">
        {message ? <Banner tone="destructive" title={message} /> : null}
        {stateView ?? (calendar ? (
          <>
            {requestList.length > 0 ? (
              <div>
                <FilterChip className="border-transparent bg-warning-surface text-warning-text hover:bg-warning-surface" onClick={() => { if (firstRequest?.slot) { setDayKey(dateKeyInZone(firstRequest.slot.start, zone)); openBooking(firstRequest.id) } }}>{t("expert.cal.toAnswer", { count })}</FilterChip>
              </div>
            ) : null}
            {events.length === 0 ? empty("upcoming") : (
              <Calendar events={events} view={view as CalView} dayKey={day} onDay={setDayKey} selectedId={selectedId} onSelect={(b) => openBooking(b.id)} zone={zone} />
            )}
          </>
        ) : items.length === 0 ? empty(scope)
          : wide ? <PastTable items={items} now={now} onOpen={openBooking} />
          : <Agenda scope={scope} items={items} busyId={busyId} now={now} onAccept={accept} onOpen={openBooking} onDecline={decline} />)}
      </div>
      <SidePanel open={!!selectedId} onOpenChange={(o) => { if (!o) { sheet.close(); setDeclining(false) } }} title={t(selected?.status === "new" ? "expert.detail.request" : "expert.detail.title")} className="sm:max-w-[520px]"
        headerAction={selectedId ? <FullPageLink href={`/bookings/${selectedId}`}>{t("expert.bookings.view")}</FullPageLink> : undefined}>
        {selectedId ? <BookingDetail key={selectedId} id={selectedId} decline={declining} embedded onChanged={reload} /> : null}
      </SidePanel>
    </div>
  )
}
