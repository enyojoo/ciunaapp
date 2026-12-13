"use client"
import * as React from "react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { AlertTriangle } from "@ciuna/ui-web"
import { Button, Card, Amount, ConfirmDialog, StatusBadge, buttonVariants, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { BookingTime } from "@/components/expert/booking-time"
import { DueChip, SlotTimer } from "./due-chip"
import { HandoverSheet } from "./handover-sheet"
import { FulfilmentChip } from "./fulfilment-chip"
import { EarningsLine } from "./earnings-line"
import { OrderStatusBadge } from "./order-status-badge"
import { dateLocale, fulfilmentKind, isNotCollected, itemsSummary, orderTotal, primaryCardAction, slotRange, type CardAction, type SellerOrder } from "./format"
import { useOrderAction } from "./use-order-action"

const ACTION_LABEL: Record<CardAction, string> = {
  accept: "orders.action.accept", start: "orders.action.start", ready: "orders.action.ready", handover: "orders.action.handover", arrange: "orders.action.arrange", deliver: "orders.action.delivered",
}

/** `compact` is the desktop board card: 12px padding and a small button. */
export function OrderCard({ order, onChanged, compact, onOpen, selected }: { order: SellerOrder; onChanged: () => void; compact?: boolean; selected?: boolean; /** Desktop board: open the order in the side panel instead of navigating. */ onOpen?: (id: string) => void }) {
  const { t, locale } = useT()
  const { run, busy } = useOrderAction()
  const [handover, setHandover] = React.useState(false)
  const [confirmDeliver, setConfirmDeliver] = React.useState(false)
  const primary = primaryCardAction(order)
  const ago = formatDistanceToNow(new Date(order.createdAt), { addSuffix: true, locale: dateLocale(locale) })
  const live = order.status === "new" || order.status === "accepted" || order.status === "preparing"
  const booking = fulfilmentKind(order.fulfillmentMode) === "booking"
  const rejected = order.status === "cancelled" && !!order.rejectReason
  const customer = order.customer?.name
  const pickup = order.pickup
  const request = order.deliveryRequest
  const notCollected = isNotCollected(order)
  const ready = !!pickup?.readyAt && live && !notCollected
  const arranged = request?.arrangement ?? null
  // One timer per card: the accept timer while New, the slot timer once a pickup is accepted. Not collected and delivery-request cards after accepting show none.
  const slotTimer = !!pickup?.slot && order.status !== "new" && live && !notCollected

  async function go() {
    if (!primary) return
    if (primary === "handover") return setHandover(true)
    if (primary === "deliver") return setConfirmDeliver(true)
    if (primary === "arrange") return
    const r = await run(order.id, primary)
    if (r.ok) onChanged()
  }
  async function deliver() {
    const r = await run(order.id, "fulfill")
    if (r.ok) { setConfirmDeliver(false); onChanged() }
  }
  const btn = cn("relative z-10", !compact && "min-h-12")

  return (
    <Card selected={selected} className={cn("relative flex flex-col gap-3", compact ? "border-transparent p-3.5 shadow-raised" : "p-4", !live && "bg-neutral-surface/60")}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1 basis-40">
          <Link href={`/orders/${encodeURIComponent(order.id)}`} onClick={onOpen ? (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onOpen(order.id) } : undefined} className="whitespace-nowrap rounded-md text-base font-semibold text-ink outline-none after:absolute after:inset-0 focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {t("orders.number", { id: order.publicId })}
          </Link>
          <p className="truncate text-sm text-muted">{customer ? `${customer} · ` : ""}{ago}</p>
        </div>
        <OrderStatusBadge order={order} />
      </div>
      {booking && order.slot ? (
        <div className="space-y-0.5">
          {order.items[0]?.title ? <p className="text-[15px] text-ink">{order.items[0].title}</p> : null}
          <BookingTime slot={{ start: order.slot.start, end: order.slot.end ?? order.slot.start, timezone: order.slot.timezone ?? null }} compact />
        </div>
      ) : (
        <p className="text-[15px] text-ink">{itemsSummary(order.items, t)}</p>
      )}
      {pickup?.slot ? <p className="text-sm text-muted">{slotRange(pickup.slot, locale, t)}{pickup.pointName ? ` · ${pickup.pointName}` : ""}</p> : null}
      {request ? (
        <p className="text-sm text-muted">
          {arranged ? [arranged.carrier, arranged.etaText].filter(Boolean).join(" · ") : [order.delivery.address, t(`orders.request.window.${["morning", "afternoon", "evening"].includes(request.window) ? request.window : "any"}`)].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <FulfilmentChip mode={order.fulfillmentMode} />
        {slotTimer ? <SlotTimer start={pickup?.slot?.start} end={pickup?.slot?.end} /> : live && !notCollected ? <DueChip dueAt={order.dueAt} /> : null}
      </div>
      {notCollected ? <p className="flex items-start gap-2 rounded-xl bg-warning-surface px-3 py-2 text-sm text-warning-text"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{t("orders.notCollected.body")}</p> : null}
      {request && live && !arranged && order.status !== "new" ? <p className="flex items-start gap-2 rounded-xl bg-warning-surface px-3 py-2 text-sm text-warning-text"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{t("orders.arrangeHint")}</p> : null}
      {rejected ? <p className="text-sm text-muted"><span className="font-semibold text-ink">{t("orders.rejectedReason")}</span> {order.rejectReason}</p> : null}
      <div className={cn("flex items-center justify-between gap-x-3 gap-y-2", compact && "flex-wrap")}>
        <Amount value={orderTotal(order)} currency={order.totals?.currency} size="large" />
        {primary === "arrange" ? (
          <Link href={`/orders/${encodeURIComponent(order.id)}#arrange-delivery`} className={cn(buttonVariants({ size: compact ? "sm" : "lg" }), btn)}>{t(ACTION_LABEL.arrange)}</Link>
        ) : primary ? (
          <Button size={compact ? "sm" : "lg"} className={btn} busy={busy === `${order.id}:${primary}`} onClick={go}>
            {t(primary === "accept" && booking ? "orders.action.acceptBooking" : ACTION_LABEL[primary])}
          </Button>
        ) : live ? (
          <span className="text-sm font-semibold text-primary-text">{t("orders.view")}</span>
        ) : null}
      </div>
      <EarningsLine order={order} className="-mt-1" />
      {pickup ? <HandoverSheet order={order} open={handover} onOpenChange={setHandover} onDone={onChanged} /> : null}
      {request ? <ConfirmDialog open={confirmDeliver} onOpenChange={setConfirmDeliver} title={t("arrange.delivered.title", { id: order.publicId })} description={t("arrange.delivered.body", { name: order.customer.name ?? t("handover.buyerFallback") })} confirmLabel={t("arrange.delivered")} cancelLabel={t("arrange.delivered.keep")} busy={busy === `${order.id}:fulfill`} onConfirm={deliver} /> : null}
    </Card>
  )
}
