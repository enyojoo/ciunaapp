"use client"
import * as React from "react"
import Link from "next/link"
import { format, formatDistanceToNow } from "date-fns"
import { ArrowLeft, Clock, Mail, MapPin, MessageSquare, Phone, SearchX, UserRound } from "@ciuna/ui-web"
import { Banner, Button, EmptyState, PageHeader, Skeleton, cn } from "@ciuna/ui-web"
import { formatMoneyDisplay } from "@ciuna/shared"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { OrderActions } from "@/components/orders/order-actions"
import { Group, Row } from "@/components/orders/detail-parts"
import { OrderStatusBadge } from "@/components/orders/order-status-badge"
import { ArrangeDelivery, RequestCard } from "@/components/orders/arrange-delivery"
import { PickupCard } from "@/components/orders/pickup-card"
import { DisputeBanner } from "@/components/orders/dispute-banner"
import { PlainStatus } from "@/components/orders/due-chip"
import { dateLocale, fulfilmentKind, isNotCollected, orderTotal, type SellerOrder, type SellerOrderEvent } from "@/components/orders/format"

interface DetailResponse { order: SellerOrder; events: SellerOrderEvent[] }

/** The whole order view. `embedded` is the 340px order panel (SellerDesktop): title and status, one meta line, a grouped list with what you earn, actions pinned at the bottom. */
export function OrderDetail({ id, embedded, sheet, onChanged }: { id: string; embedded?: boolean; /** Inside the right-hand sheet: the sheet header carries the order number and "Open full order", and timeline and email stay in the full order. */ sheet?: boolean; /** The panel is open beside a list: tell it to refetch after an action. */ onChanged?: () => void }) {
  const { t, locale } = useT()
  const errText = useErrorText()
  const { data, error, loading, reload, setData } = useQuery<DetailResponse>(`orders:detail:${id}`, () => api<DetailResponse>(`/api/merchant/orders/${encodeURIComponent(id)}`), { refreshMs: 30_000 })
  const dl = dateLocale(locale)
  // "Arrange delivery" on a list card links here with a hash; the card exists only once the order has loaded.
  const loaded = !!data
  React.useEffect(() => {
    if (loaded && window.location.hash === "#arrange-delivery") document.getElementById("arrange-delivery")?.scrollIntoView({ block: "start" })
  }, [loaded])

  const back = embedded ? null : (
    <Link href="/orders" className="inline-flex min-h-12 items-center gap-1.5 rounded-lg text-sm font-semibold text-primary-text outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <ArrowLeft className="size-4" aria-hidden />
      {t("orders.back")}
    </Link>
  )

  if (loading && !data) {
    return (
      <>
        {back}
        <div className="space-y-4" aria-busy="true"><Skeleton className="h-10 w-56" /><Skeleton className="h-48" /><Skeleton className="h-32" /></div>
      </>
    )
  }
  if (!data) {
    const notFound = error?.code === "ORDER_NOT_FOUND"
    return (
      <>
        {back}
        {notFound ? (
          <EmptyState icon={<SearchX />} title={errText("ORDER_NOT_FOUND")} />
        ) : (
          <Banner tone="destructive" title={errText(error?.code)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} />
        )}
      </>
    )
  }

  const { order, events } = data
  const cur = order.totals?.currency
  const tz = order.slot?.timezone
  const fmtSlot = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: tz || undefined }).format(new Date(iso))
    } catch {
      return format(new Date(iso), "PPp", { locale: dl })
    }
  }
  const money = (v: number) => formatMoneyDisplay(v, cur ?? "RUB", { breakdown: true })
  const live = order.status === "new" || order.status === "accepted" || order.status === "preparing"
  const mode = order.fulfillmentMode
  const kind = fulfilmentKind(mode)
  const pickup = mode === "pickup"
  const request = mode === "delivery_request"
  const notCollected = isNotCollected(order)
  const hasActions = order.actions.length > 0 && !(request && order.actions.every((a) => ["arrange_delivery", "fulfill"].includes(a)))
  const eventText = (e: SellerOrderEvent) => e.message || (["ready", "handed_over", "delivery_arranged", "delivery_updated", "not_collected"].includes(e.kind) ? t(`orders.event.${e.kind}`) : e.kind.replace(/_/g, " "))
  const done = (o: SellerOrder) => { setData({ order: o, events }); void reload(); onChanged?.() }
  const e = order.earnings
  const earnCur = e?.currency ?? cur ?? "RUB"
  const byTime = live && order.dueAt && (kind === "delivery" || kind === "pickup") ? t(kind === "pickup" ? "orders.pickupBy" : "orders.deliveryBy", { time: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(order.dueAt)) }) : t(`orders.mode.${kind}`)
  const meta = [order.customer.name, byTime].filter(Boolean).join(" · ")
  const phoneHref = order.customer.phone ? `tel:${order.customer.phone.replace(/[^\d+]/g, "")}` : undefined

  const banners = (
    <>
      <DisputeBanner dispute={order.dispute} />
      {notCollected ? <Banner tone="warning" title={t("orders.notCollected")}>{t("orders.notCollected.body")}</Banner> : null}
      {error ? <Banner tone="warning" title={errText(error.code)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} /> : null}
      {order.exception ? <Banner tone="warning" title={t("orders.exception.title")}>{t("errors.CONTACT_SUPPORT")}</Banner> : null}
    </>
  )

  // Items, then what you earn. The panel keeps it to the design rows; the full view adds delivery, total and the fee.
  const lines = (
    <Group>
      {order.items.map((it) => <Row key={it.id} title={`${it.title} ×${it.quantity}`} value={money(it.unitPrice * it.quantity)} />)}
      {!embedded && order.totals?.deliveryFee ? <Row title={t("orders.deliveryFee")} value={money(order.totals.deliveryFee)} /> : null}
      {!embedded && order.totals ? <Row title={t("orders.total")} value={money(orderTotal(order))} /> : null}
      {!embedded && e ? <Row title={e.percent != null ? t("orders.feeRate", { percent: String(Math.round(e.percent * 100) / 100) }) : t("orders.fee")} value={`−${formatMoneyDisplay(e.fee, earnCur, { breakdown: true })}`} /> : null}
      {e && order.status !== "cancelled" ? <Row title={t("orders.earnAfterFeeLabel")} meta={!embedded && e.estimated ? t("orders.earnEstimate") : undefined} value={formatMoneyDisplay(e.net, earnCur, { breakdown: true })} /> : null}
    </Group>
  )

  const noteGroup = order.note ? <Group title={t("orders.note")}><Row icon={<MessageSquare aria-hidden />} title={<span className="whitespace-pre-wrap font-medium">{order.note}</span>} /></Group> : null
  const slotGroup = order.slot ? (
    <Group title={t("orders.slot")}>
      <Row icon={<Clock aria-hidden />} title={`${fmtSlot(order.slot.start)}${order.slot.end ? ` – ${new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone: tz || undefined }).format(new Date(order.slot.end))}` : ""}`} meta={tz ? t("orders.slot.timezone", { tz }) : undefined} />
    </Group>
  ) : null
  const digitalGroup = order.digitalContent ? <Group title={t("orders.digital")}><Row title={<pre className="whitespace-pre-wrap break-words font-sans text-[15px] font-medium">{order.digitalContent}</pre>} meta={t("orders.digital.hint")} /></Group> : null
  const customerGroup = (
    <Group title={t("orders.customer")}>
      <Row icon={<UserRound aria-hidden />} title={`${order.customer.name ?? t("orders.customer.unknown")}${order.customer.phone ? ` · ${order.customer.phone}` : ""}`} meta={phoneHref ? t("orders.tapToCall") : undefined} href={phoneHref} />
      {order.customer.email && !sheet ? <Row icon={<Mail aria-hidden />} title={<span className="break-all">{order.customer.email}</span>} href={`mailto:${order.customer.email}`} /> : null}
      <Row icon={<MessageSquare aria-hidden />} title={t("orders.messageCustomer")} href={`/messages/${order.id}`} />
    </Group>
  )
  const whereGroup = mode === "delivery" || mode === "in_person_appointment" ? (
    <Group title={t(mode === "delivery" ? "orders.deliveryTo" : "orders.location")}>
      <Row icon={<MapPin aria-hidden />} title={(mode === "in_person_appointment" ? order.delivery.pickupLocation ?? order.delivery.address : order.delivery.address) ?? t("orders.noAddress")} />
    </Group>
  ) : null
  const timeline = (
    <Group title={t("orders.timeline")}>
      {events.length === 0 ? <Row title={<span className="font-medium text-ink-2">{t("orders.timeline.empty")}</span>} /> : (
        <ol className="space-y-3 px-4 py-3.5">
          {events.map((ev, i) => (
            // The design's timeline: what happened is green, the latest step has a halo, and a line joins them.
            <li key={ev.id} className="relative flex gap-3">
              {i < events.length - 1 ? <span aria-hidden className="absolute -bottom-3 left-[5px] top-5 w-0.5 bg-success-surface" /> : null}
              <span aria-hidden className={`mt-1.5 size-3 shrink-0 rounded-full bg-success ${i === events.length - 1 ? "ring-4 ring-primary-tint" : ""}`} />
              <div className="min-w-0">
                <p className="text-[15px] text-ink">{eventText(ev)}</p>
                <p className="text-[13px] text-ink-2"><time dateTime={ev.created_at}>{format(new Date(ev.created_at), "PPp", { locale: dl })}</time></p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Group>
  )

  if (embedded) {
    return (
      <div className="flex min-h-full flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          {sheet ? <span /> : <h3 className="text-lg font-[650] leading-6 text-ink">{t("orders.number", { id: order.publicId })}</h3>}
          <OrderStatusBadge order={order} />
        </div>
        <p className="-mt-2 text-[13px] font-medium leading-[18px] text-ink-2">{meta}</p>
        {banners}
        {request ? <><RequestCard order={order} /><ArrangeDelivery order={order} onDone={done} /></> : null}
        {lines}
        {noteGroup}
        {slotGroup}
        {digitalGroup}
        {pickup ? <PickupCard order={order} /> : whereGroup}
        {customerGroup}
        {sheet ? null : timeline}
        <OrderActions order={order} onDone={done} layout={sheet ? "sheet" : "panel"} />
        {sheet ? null : <Link href={`/orders/${encodeURIComponent(order.id)}`} className="self-center rounded-lg py-1 text-sm font-semibold text-primary-text outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">{t("orders.openFull")}</Link>}
      </div>
    )
  }

  const heroNew = order.status === "new" && !!order.dueAt
  return (
    <div className={hasActions ? "pb-24 md:pb-0" : undefined}>
      <PageHeader
        back={back ?? undefined}
        title={t("orders.number", { id: order.publicId })}
        description={`${meta} · ${formatDistanceToNow(new Date(order.createdAt), { addSuffix: true, locale: dl })}`}
        action={<div className="flex items-center gap-3"><OrderStatusBadge order={order} /><OrderActions order={order} onDone={done} layout="header" /></div>}
      />
      <div className="mb-4 space-y-3 empty:hidden">{banners}</div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-4">
          {heroNew ? (
            <div className="rounded-[28px] bg-hero p-5 text-white">
              <p className="mb-2 text-xs font-semibold uppercase leading-4 tracking-[.04em] text-on-hero-2">{t("orders.hero.new")}</p>
              <PlainStatus order={order} className="block text-[26px] font-bold leading-8 text-white" />
              <p className="mt-1.5 text-sm text-on-hero-2">{t("orders.hero.released")}</p>
            </div>
          ) : null}
          {request ? <><RequestCard order={order} /><ArrangeDelivery order={order} onDone={done} /></> : null}
          {lines}
          {noteGroup}
          {slotGroup}
          {digitalGroup}
        </div>
        <div className="space-y-4">
          {customerGroup}
          {pickup ? <PickupCard order={order} /> : whereGroup}
          {timeline}
          <OrderActions order={order} onDone={done} />
        </div>
      </div>
    </div>
  )
}
