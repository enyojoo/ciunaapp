"use client"
import * as React from "react"
import Link from "next/link"
import { formatMoneyDisplay } from "@ciuna/shared"
import { ArrowLeft, Mail, MessageSquare, Phone, Video } from "@ciuna/ui-web"
import { Banner, Button, Card, CardBody, CardHeader, ConfirmDialog, Field, Input, PageHeader, Skeleton, Textarea, useToast } from "@ciuna/ui-web"
import { api } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useT } from "@/lib/i18n"
import { Avatar, Group, HeroCard, Row } from "@/components/expert/ds"
import { ExpertOnly, bookingStatusLabel, intlLocale, useExpertError, type Booking } from "@/components/expert/shared"
import { DisputeBanner } from "@/components/orders/dispute-banner"
import type { OrderDispute } from "@/components/orders/format"
import { formatDateInZone, formatDayShort, formatDuration, formatInZone, isHttps, sessionEnded, browserTimeZone, zoneAbbr, zonesDiffer } from "@/components/expert/logic"

interface Detail {
  order: Omit<Booking, "serviceTitle" | "customerName" | "totals"> & {
    title: string | null
    items: Array<{ id: string; title: string; quantity: number }>
    totals: { currency: string; subtotal: number } | null
    earnings?: { currency: string | null; gross: number; fee: number; net: number; percent: number | null; estimated: boolean } | null
    customer: { name: string | null; phone: string | null; email: string | null }
    note: string | null
    dispute?: OrderDispute | null
  }
  events: Array<{ id: string; kind: string; created_at: string; message: string | null }>
}

/** The meeting event message is "<url>\n<instructions>"; split it back for the form. */
function parseMeeting(message: string | null | undefined) {
  const lines = (message ?? "").split("\n")
  if (lines[0]?.startsWith("https://")) return { url: lines[0], instructions: lines.slice(1).join("\n") }
  return { url: "", instructions: message ?? "" }
}

/** The whole booking: the full page at /bookings/[id], or `embedded` inside the right-hand sheet. `decline` opens the decline question at once. */
export function BookingDetail({ id, decline, embedded, onChanged }: { id: string; decline?: boolean; embedded?: boolean; onChanged?: () => void }) {
  const { t, locale } = useT()
  const toast = useToast()
  const errText = useExpertError()
  const { data, error, loading, reload } = useQuery<Detail>(`expert/booking/${id}`, () => api(`/api/merchant/orders/${id}`), { refreshMs: 30_000 })
  const order = data?.order
  const [now, setNow] = React.useState(() => new Date())
  const wantsDecline = React.useRef(Boolean(decline))
  React.useEffect(() => { const i = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(i) }, [])

  const [sheet, setSheet] = React.useState<null | "reject" | "fulfill">(null)
  const [text, setText] = React.useState("")
  const [tried, setTried] = React.useState(false)
  const [busy, setBusy] = React.useState<null | "accept" | "reject" | "fulfill">(null)
  const [message, setMessage] = React.useState<string | null>(null)

  // The list's Decline button opens the booking with the question already asked.
  React.useEffect(() => {
    if (wantsDecline.current && order?.actions.includes("reject")) { wantsDecline.current = false; setText(""); setTried(false); setSheet("reject") }
  }, [order])

  const meeting = React.useMemo(() => parseMeeting(data?.events.find((e) => e.kind === "meeting_link")?.message), [data])
  const [url, setUrl] = React.useState("")
  const [instr, setInstr] = React.useState("")
  const [meetBusy, setMeetBusy] = React.useState(false)
  const [meetTried, setMeetTried] = React.useState(false)
  const [meetMsg, setMeetMsg] = React.useState<{ tone: "success" | "destructive"; text: string } | null>(null)
  const seeded = React.useRef(false)
  React.useEffect(() => {
    if (data && !seeded.current) { seeded.current = true; setUrl(meeting.url); setInstr(meeting.instructions) }
  }, [data, meeting])

  async function act(action: "accept" | "reject" | "fulfill") {
    setTried(true)
    setMessage(null)
    const payload: Record<string, unknown> = { action }
    if (action === "reject") { if (text.trim().length < 3) return; payload.reason = text.trim() }
    if (action === "fulfill") { if (!text.trim()) return; payload.note = text.trim() }
    setBusy(action)
    try {
      await api(`/api/merchant/orders/${id}/actions`, { method: "POST", json: payload })
      invalidate("expert/")
      invalidate("orders")
      await reload()
      onChanged?.()
      setSheet(null)
      setText("")
      setTried(false)
      toast.show(t(`expert.detail.done.${action}`))
    } catch (e) {
      setSheet(null)
      setMessage(errText(e))
      if (!embedded) window.scrollTo({ top: 0, behavior: "smooth" })
      await reload()
    } finally {
      setBusy(null)
    }
  }

  async function saveMeeting() {
    setMeetTried(true)
    setMeetMsg(null)
    if ((url.trim() && !isHttps(url)) || (!url.trim() && !instr.trim())) return
    setMeetBusy(true)
    try {
      await api(`/api/merchant/expert/bookings/${id}/meeting`, { method: "PUT", json: { meetingUrl: url.trim() || null, instructions: instr.trim() || null } })
      invalidate("expert/")
      setMeetMsg({ tone: "success", text: t("expert.detail.meeting.saved") })
      await reload()
    } catch (e) {
      setMeetMsg({ tone: "destructive", text: errText(e) })
    } finally {
      setMeetBusy(false)
    }
  }

  const back = <Link href="/bookings" className="inline-flex h-12 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" />{t("expert.bookings.title")}</Link>

  if (!order) {
    return (
      <div>
        {embedded ? null : <PageHeader back={back} title={t("expert.detail.title")} />}
        {loading ? <div className="space-y-3"><Skeleton className="h-32" /><Skeleton className="h-40" /></div>
          : <Banner tone="destructive" title={errText(error)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} />}
      </div>
    )
  }

  const ended = sessionEnded(order.slot?.end, now)
  const canAccept = order.actions.includes("accept")
  const canReject = order.actions.includes("reject")
  const canFulfill = order.actions.includes("fulfill")
  const showMeeting = order.status === "accepted" || order.status === "preparing"
  const zone = order.slot?.timezone || browserTimeZone()
  const urlBad = meetTried && url.trim() && !isHttps(url)
  const meetEmpty = meetTried && !url.trim() && !instr.trim()

  const loc = intlLocale(locale)
  const mine = browserTimeZone()
  const minutes = order.slot ? Math.round((Date.parse(order.slot.end) - Date.parse(order.slot.start)) / 60_000) : null
  const otherZone = order.slot && zonesDiffer(order.slot.start, zone, mine)
  const heroMeta = order.slot
    ? [minutes ? formatDuration(minutes, { h: t("expert.unit.h"), min: t("expert.unit.min") }) : null, zoneAbbr(order.slot.start, zone, loc), otherZone ? `${t("expert.bookings.yours")} ${formatDateInZone(order.slot.start, mine, loc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} ${zoneAbbr(order.slot.start, mine, loc)}` : null].filter(Boolean).join(" · ")
    : null
  const respond = order.status === "new" && order.dueAt ? t(order.overdue ? "expert.bookings.overdue" : "expert.bookings.respond_by", { time: formatInZone(order.dueAt, zone, loc) }) : null
  const earnNet = order.earnings && order.status !== "cancelled" ? formatMoneyDisplay(order.earnings.net, order.earnings.currency ?? order.totals?.currency ?? "RUB") : null
  const hasBar = canAccept || canReject || canFulfill
  const contact = "relative flex min-h-14 items-center gap-3 px-4 py-2.5 text-base font-semibold text-ink outline-none hover:bg-plate-quiet/60 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"

  return (
    <div className={embedded ? "flex min-h-full flex-col" : hasBar ? "pb-40 md:pb-8" : "pb-8"}>
      {embedded ? null : <PageHeader back={back} title={t(order.status === "new" ? "expert.detail.request" : "expert.detail.title")} />}
      <div className={embedded ? "flex flex-1 flex-col gap-3.5" : "mx-auto max-w-2xl space-y-3.5"}>
        {message ? <Banner tone="destructive" title={message} /> : null}
        <DisputeBanner dispute={order.dispute} />
        {order.exception ? <Banner tone="warning" title={t("expert.detail.exception")}>{order.exception}</Banner> : null}

        <HeroCard eyebrow={order.status === "new" ? t("expert.detail.requested") : bookingStatusLabel(t, order)}>
          <p className="text-2xl font-bold leading-[30px]">{order.slot ? `${formatDayShort(order.slot.start, zone, loc, true)}, ${formatDateInZone(order.slot.start, zone, loc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}` : t("expert.bookings.no_slot")}</p>
          {heroMeta ? <p className="mt-1.5 text-sm text-[#C5CAD6]">{heroMeta}</p> : null}
          {respond ? <p className="text-sm text-[#C5CAD6]">{respond}</p> : null}
        </HeroCard>

        <Group>
          <Row
            lead={<Avatar name={order.customer.name} size={40} />}
            title={order.customer.name ?? t("expert.bookings.customer")}
            meta={`#${order.publicId}`}
            value={undefined}
            badge={<Link href={`/messages/${encodeURIComponent(order.id)}`} aria-label={t("messages.title")} className="relative z-10 inline-flex size-10 items-center justify-center rounded-full text-ink outline-none hover:bg-plate-quiet focus-visible:ring-[3px] focus-visible:ring-ring/50"><MessageSquare className="size-5" aria-hidden /></Link>}
          />
          {order.customer.email ? <a href={`mailto:${order.customer.email}`} className={contact}><Mail className="size-5 text-ink-2" aria-hidden />{order.customer.email}</a> : null}
          {order.customer.phone ? <a href={`tel:${order.customer.phone}`} className={contact}><Phone className="size-5 text-ink-2" aria-hidden />{order.customer.phone}</a> : null}
          <Row title={order.title ?? t("expert.bookings.session")} value={order.totals ? formatMoneyDisplay(order.totals.subtotal, order.totals.currency) : undefined} />
          {earnNet ? <Row title={t("expert.detail.earnAfterFee")} meta={order.earnings?.percent != null ? t("orders.feeRate", { percent: String(Math.round(order.earnings.percent * 100) / 100) }) : undefined} value={earnNet} /> : null}
        </Group>

        {order.note ? (
          <Group title={t("expert.detail.clientNote")}>
            <div className="p-4 text-[15px] text-ink"><p className="whitespace-pre-wrap">{order.note}</p></div>
          </Group>
        ) : null}

        {showMeeting ? (
          <Card>
            <CardHeader title={t("expert.detail.meeting")} description={t("expert.detail.meeting.hint")} />
            <CardBody className="space-y-4">
              {meetMsg ? <Banner tone={meetMsg.tone} title={meetMsg.text} /> : null}
              <Field label={t("expert.detail.meeting.url")} error={urlBad ? t("expert.detail.meeting.url.err") : null}>
                <Input type="url" inputMode="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
              </Field>
              <Field label={t("expert.detail.meeting.instructions")} error={meetEmpty ? t("errors.MEETING_EMPTY") : null}>
                <Textarea rows={3} value={instr} onChange={(e) => setInstr(e.target.value)} maxLength={2000} />
              </Field>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="secondary" onClick={saveMeeting} busy={meetBusy}><Video />{t("expert.detail.meeting.save")}</Button>
                {meeting.url ? <a href={meeting.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary-text underline-offset-4 hover:underline">{t("expert.detail.meeting.open")}</a> : null}
              </div>
            </CardBody>
          </Card>
        ) : null}

        {hasBar ? (
          <div className={embedded ? "sticky -bottom-4 z-10 -mx-5 -mb-4 mt-auto border-t border-hairline bg-white px-5 py-3" : "fixed inset-x-0 bottom-[calc(5.4rem+env(safe-area-inset-bottom))] z-30 bg-white px-4 py-3 shadow-[0_-1px_0_var(--hairline)] md:static md:z-auto md:bg-transparent md:p-0 md:shadow-none"}>
            {canFulfill && !ended && order.slot ? <p className="mb-2 text-center text-[13px] font-medium leading-[18px] text-ink-2">{t("expert.detail.fulfill.wait", { time: formatInZone(order.slot.end, zone, loc) })}</p> : null}
            <div className="mx-auto flex max-w-2xl items-center gap-3 [&>*]:flex-1">
              {canReject ? <Button size="lg" variant="danger-quiet" onClick={() => { setText(""); setTried(false); setSheet("reject") }}>{t("expert.detail.reject")}</Button> : null}
              {canFulfill ? <Button size="lg" disabled={!ended} onClick={() => { setText(""); setTried(false); setSheet("fulfill") }}>{t("expert.detail.fulfill")}</Button> : null}
              {canAccept ? <Button size="lg" onClick={() => act("accept")} busy={busy === "accept"}>{t("expert.bookings.accept")}</Button> : null}
            </div>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={sheet === "reject"}
        onOpenChange={(o) => !o && setSheet(null)}
        title={t("expert.detail.reject.title")}
        description={t("expert.detail.reject.body")}
        confirmLabel={t("expert.detail.reject.confirm")}
        cancelLabel={t("action.cancel")}
        destructive
        busy={busy === "reject"}
        onConfirm={() => act("reject")}
      >
        <Field label={t("expert.detail.reject.reason")} required error={tried && text.trim().length < 3 ? t("errors.REASON_REQUIRED") : null}>
          <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={sheet === "fulfill"}
        onOpenChange={(o) => !o && setSheet(null)}
        title={t("expert.detail.fulfill.title")}
        description={t("expert.detail.fulfill.body")}
        confirmLabel={t("expert.detail.fulfill")}
        cancelLabel={t("action.cancel")}
        busy={busy === "fulfill"}
        onConfirm={() => act("fulfill")}
      >
        <Field label={t("expert.detail.fulfill.note")} required error={tried && !text.trim() ? t("errors.NOTE_REQUIRED") : null}>
          <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
        </Field>
      </ConfirmDialog>
    </div>
  )
}
