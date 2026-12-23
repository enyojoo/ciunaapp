"use client"
import * as React from "react"
import Link from "next/link"
import { AlertTriangle } from "@ciuna/ui-web"
import { Button, Amount, ConfirmDialog, buttonVariants, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { BookingTime } from "@/components/expert/booking-time"
import { PlainStatus } from "./due-chip"
import { HandoverSheet } from "./handover-sheet"
import { RejectSheet } from "./reject-sheet"
import { EarningsLine } from "./earnings-line"
import { fulfilmentKind, isNotCollected, itemsLine, orderTotal, primaryCardAction, slotRange, type CardAction, type SellerOrder } from "./format"
import { useOrderAction } from "./use-order-action"
import { TableRow, td } from "@/components/record-table"

const ACTION_LABEL: Record<CardAction, string> = {
  accept: "orders.action.accept", start: "orders.action.start", ready: "orders.action.ready", handover: "orders.action.handover", arrange: "orders.action.arrange", deliver: "orders.action.delivered", out: "orders.action.out", deliverOwn: "orders.action.delivered",
}

/**
 * Order card, from the SellerDesktop and SellerResponsiveOrders cards.
 * `board` (desktop columns and the tablet list): raised plate; "#58644" and the status text on the first row, "Ada O. · Delivery" as meta, amount and one small action.
 * `row` (phone list): "#58644 · Ada O." and the status text, items and fulfilment as meta, then Accept and Reject side by side.
 * `table` (from 768px): one table row with the same words and actions.
 */
export function OrderCard({ order, onChanged, variant = "row", onOpen, selected }: { order: SellerOrder; onChanged: () => void; variant?: "board" | "row" | "table"; selected?: boolean; /** Open the order in the right-hand sheet instead of navigating. */ onOpen?: (id: string) => void }) {
  const { t, locale } = useT()
  const { run, busy } = useOrderAction()
  const [handover, setHandover] = React.useState(false)
  const [rejecting, setRejecting] = React.useState(false)
  const [confirmDeliver, setConfirmDeliver] = React.useState(false)
  const board = variant === "board"
  const primary = primaryCardAction(order)
  const live = order.status === "new" || order.status === "accepted" || order.status === "preparing"
  const kind = fulfilmentKind(order.fulfillmentMode)
  const booking = kind === "booking"
  const rejected = order.status === "cancelled" && !!order.rejectReason
  const customer = order.customer?.name
  const pickup = order.pickup
  const request = order.deliveryRequest
  const notCollected = isNotCollected(order)
  const arranged = request?.arrangement ?? null
  const canReject = order.status === "new" && (order.actions as string[]).includes("reject")
  const mode = t(`orders.mode.${kind}`)

  async function go() {
    if (!primary) return
    if (primary === "handover") return setHandover(true)
    if (primary === "deliver" || primary === "deliverOwn") return setConfirmDeliver(true)
    if (primary === "arrange") return
    const r = await run(order.id, primary === "out" ? "out_for_delivery" : primary)
    if (r.ok) onChanged()
  }
  async function deliver() {
    const r = await run(order.id, "fulfill")
    if (r.ok) { setConfirmDeliver(false); onChanged() }
  }
  const btn = "relative z-10"
  const size = "sm" as const
  const openInSheet = onOpen ? (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onOpen(order.id) } : undefined
  const table = variant === "table"
  const link = (
    <Link href={`/orders/${encodeURIComponent(order.id)}`} scroll={false} onClick={openInSheet} className={cn("min-w-0 rounded-md text-ink outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", table ? "whitespace-nowrap font-semibold hover:underline" : "truncate whitespace-nowrap text-base font-bold after:absolute after:inset-0 after:rounded-[20px]")}>
      {board || table ? t("orders.numberShort", { id: order.publicId }) : t("orders.numberCustomer", { id: order.publicId, name: customer ?? t("orders.customer.unknown") })}
    </Link>
  )
  const actionLabel = primary ? t(primary === "accept" && booking ? "orders.action.acceptBooking" : ACTION_LABEL[primary]) : null
  const action = primary === "arrange" ? (
    <Link href={`/orders/${encodeURIComponent(order.id)}#arrange-delivery`} scroll={false} onClick={openInSheet} className={cn(buttonVariants({ size }), btn)}>{actionLabel}</Link>
  ) : primary ? (
    <Button size={size} className={btn} busy={busy === `${order.id}:${primary}`} onClick={go}>{actionLabel}</Button>
  ) : null
  const rejectBtn = canReject ? <Button size={size} variant="danger-quiet" className={btn} onClick={() => setRejecting(true)}>{t("orders.action.reject")}</Button> : null

  // Lines the design card does not draw but the work needs: slot, delivery request, warnings, the reason on a rejected order.
  const extra = (
    <>
      {pickup?.slot ? <p className="text-[13px] font-medium leading-[18px] text-ink-2">{slotRange(pickup.slot, locale, t)}{pickup.pointName ? ` · ${pickup.pointName}` : ""}</p> : null}
      {request ? (
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">
          {arranged ? [arranged.carrier, arranged.etaText].filter(Boolean).join(" · ") : [order.delivery.address, t(`orders.request.window.${["morning", "afternoon", "evening"].includes(request.window) ? request.window : "any"}`)].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      {notCollected ? <p className="flex items-start gap-2 rounded-xl bg-warning-surface px-3 py-2 text-sm text-warning-text"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{t("orders.notCollected.body")}</p> : null}
      {request && live && !arranged && order.status !== "new" ? <p className="flex items-start gap-2 rounded-xl bg-warning-surface px-3 py-2 text-sm text-warning-text"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{t("orders.arrangeHint")}</p> : null}
      {rejected ? <p className="text-[13px] font-medium leading-[18px] text-ink-2"><span className="font-semibold text-ink">{t("orders.rejectedReason")}</span> {order.rejectReason}</p> : null}
    </>
  )
  const dialogs = (
    <>
      {pickup ? <HandoverSheet order={order} open={handover} onOpenChange={setHandover} onDone={onChanged} /> : null}
      {canReject ? <RejectSheet order={order} open={rejecting} onOpenChange={setRejecting} onDone={onChanged} /> : null}
      {request || order.fulfillmentMode === "delivery" ? <ConfirmDialog open={confirmDeliver} onOpenChange={setConfirmDeliver} title={t("arrange.delivered.title", { id: order.publicId })} description={t("arrange.delivered.body", { name: order.customer.name ?? t("handover.buyerFallback") })} confirmLabel={t("arrange.delivered")} cancelLabel={t("arrange.delivered.keep")} busy={busy === `${order.id}:fulfill`} onConfirm={deliver} /> : null}
    </>
  )
  const bookingLine = booking && order.slot ? <BookingTime slot={{ start: order.slot.start, end: order.slot.end ?? order.slot.start, timezone: order.slot.timezone ?? null }} compact /> : null

  if (table) {
    return (
      <TableRow onOpen={() => onOpen?.(order.id)} className={cn(selected && "bg-primary-tint")}>
        <td className={cn(td, "align-top")}>
          {link}
          <p className="text-ink-2">{customer ?? t("orders.customer.unknown")}</p>
          <p className="text-ink-2 xl:hidden">{mode}</p>
        </td>
        <td className={cn(td, "hidden align-top xl:table-cell")}>
          <p className="max-w-64 text-ink">{booking && order.items[0]?.title ? order.items[0].title : itemsLine(order.items, t)}</p>
          <p className="text-ink-2">{mode}</p>
        </td>
        <td className={cn(td, "w-full min-w-40 align-top")}>
          <PlainStatus order={order} />
          <div className="mt-1 flex flex-col items-start gap-1">{bookingLine}{extra}</div>
        </td>
        <td className={cn(td, "whitespace-nowrap text-right align-top tabular-nums")}>
          <Amount value={orderTotal(order)} currency={order.totals?.currency} className="!text-[13px] font-semibold" />
          <EarningsLine order={order} className="hidden !text-[12px] 2xl:block" />
        </td>
        <td className={cn(td, "align-top")}>
          <div className="flex flex-col items-stretch justify-end gap-2 lg:flex-row">{action}{rejectBtn}</div>
          {dialogs}
        </td>
      </TableRow>
    )
  }
  if (board) {
    return (
      <div className={cn("relative flex flex-col gap-1.5 rounded-[20px] p-3.5 shadow-raised", selected ? "bg-primary-tint ring-1 ring-primary-border" : "bg-white", !live && "opacity-80")}>
        {/* Number on the left, status on the right. The status never wraps and is right-aligned, so a ticking timer or a change from "Accept in" to "Overdue" cannot move the number. */}
        <div className="flex items-baseline justify-between gap-3">{link}<span className="flex-none text-right"><PlainStatus order={order} /></span></div>
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">{customer ? `${customer} · ` : ""}{mode}</p>
        {bookingLine}
        {extra}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <Amount value={orderTotal(order)} currency={order.totals?.currency} className="font-semibold" />
          {action ?? (live && !primary ? <span className="text-sm font-semibold text-primary-text">{t("orders.view")}</span> : null)}
        </div>
        <EarningsLine order={order} />
        {dialogs}
      </div>
    )
  }
  return (
    <div className={cn("relative flex flex-col gap-2 rounded-[20px] bg-white px-4 py-3.5", selected && "bg-primary-tint", !live && "bg-white/70")}>
      <div className="flex items-baseline justify-between gap-3">{link}<span className="flex-none text-right"><PlainStatus order={order} /></span></div>
      <p className="text-[13px] font-medium leading-[18px] text-ink-2">{booking && order.items[0]?.title ? order.items[0].title : itemsLine(order.items, t)}{` · ${mode}`}</p>
      {bookingLine}
      {extra}
      {action || rejectBtn ? <div className="flex flex-wrap gap-2">{action}{rejectBtn}</div> : live ? <span className="text-sm font-semibold text-primary-text">{t("orders.view")}</span> : null}
      <EarningsLine order={order} />
      {dialogs}
    </div>
  )
}
