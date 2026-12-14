"use client"
import * as React from "react"
import { Timer } from "@ciuna/ui-web"
import { DueTimer, minutesUntil, cn, type DueTimerLabels } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { isNotCollected, type SellerOrder } from "./format"

/** Seller wrapper over the shared DueTimer: localised words, running, warning under 5 minutes, overdue. 28px on cards, 36px (`md`) in the detail header. */
export function DueChip({ dueAt, size = "sm", className }: { dueAt: string | null; size?: "sm" | "md"; className?: string }) {
  const { t } = useT()
  const labels = React.useMemo<DueTimerLabels>(() => ({
    dueIn: (time) => t("orders.due.in", { time }),
    overdue: (time) => t("orders.due.overdue", { time }),
    span: (h, m) => (h > 0 ? t("orders.duration.hm", { h, m }) : t("orders.duration.m", { m })),
  }), [t])
  return <DueTimer dueAt={dueAt} size={size} labels={labels} className={className} />
}

/** Warning threshold for pickup slots, in minutes before the slot starts. SLA timers keep 5. */
export const SLOT_WARN_MINUTES = 15

/**
 * Pickup timer: counts to the slot start ("Pickup in 1 h 20 min"), warning inside 15 minutes, then "Slot started 5 min ago" and
 * "Slot ended 45 min ago". Never destructive: a missed slot is amber, so the shared DueTimer (which turns red once overdue) is not used here.
 * Refreshes every 30 seconds. The design card calls for a slot-timer family in DueTimer itself; until ui-web has it this stays in Seller.
 */
export function SlotTimer({ start, end, size = "sm", plain, className }: { start: string | null | undefined; end?: string | null; size?: "sm" | "md"; /** Design card: bare coloured text, no pill. */ plain?: boolean; className?: string }) {
  const { t } = useT()
  const [tick, setTick] = React.useState(() => Date.now())
  React.useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  if (!start) return null
  const span = (mins: number) => {
    const abs = Math.abs(mins)
    const h = Math.floor(abs / 60), m = abs % 60
    return h > 0 ? t("orders.duration.hm", { h, m }) : t("orders.duration.m", { m })
  }
  const toStart = minutesUntil(start, tick)
  const toEnd = end ? minutesUntil(end, tick) : null
  let text: string
  let warn: boolean
  if (toStart >= 0) { text = t("orders.slotTimer.in", { time: span(toStart) }); warn = toStart < SLOT_WARN_MINUTES }
  else if (toEnd !== null && toEnd < 0) { text = t("orders.slotTimer.ended", { time: span(toEnd) }); warn = true }
  else { text = t("orders.slotTimer.started", { time: span(toStart) }); warn = true }
  if (plain) return <span data-state={warn ? "warning" : "running"} className={cn("whitespace-nowrap text-xs font-semibold tabular-nums", warn ? "text-warning-text" : "text-neutral-text", className)}>{text}</span>
  return (
    <span data-state={warn ? "warning" : "running"} className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 font-semibold", size === "md" ? "h-9 text-sm" : "h-7 text-xs", warn ? "border-warning-text/30 bg-warning-surface text-warning-text" : "border-hairline bg-white text-ink", className)}>
      <Timer className={size === "md" ? "size-4" : "size-3.5"} aria-hidden />
      {text}
    </span>
  )
}

const clock = (iso: string, locale: string) => {
  try { return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)) } catch { return iso.slice(11, 16) }
}

/**
 * The plain status text on the first row of an order card (design: StatusBadge plain). "Accept in 3:20" while New (counts down by the second),
 * "Ready by 18:35" once accepted, the pickup slot timer, "Waiting 4 min" for a packed pickup, "Not collected". Amber for what needs the seller, neutral otherwise.
 */
export function PlainStatus({ order, className }: { order: SellerOrder; className?: string }) {
  const { t, locale } = useT()
  const isNew = order.status === "new"
  const [tick, setTick] = React.useState(() => Date.now())
  React.useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), isNew ? 1000 : 30_000)
    return () => clearInterval(id)
  }, [isNew])
  const live = isNew || order.status === "accepted" || order.status === "preparing"
  const cls = (tone: "warning" | "neutral" | "destructive") => cn("whitespace-nowrap text-xs font-semibold", tone === "warning" ? "text-warning-text" : tone === "destructive" ? "text-destructive-text" : "text-neutral-text", className)
  const pickup = order.pickup
  if (live && isNotCollected(order)) return <span className={cls("warning")}>{t("orders.notCollected")}</span>
  if (live && pickup?.readyAt) {
    const mins = Math.max(0, Math.floor((tick - new Date(pickup.readyAt).getTime()) / 60_000))
    return <span className={cls("neutral")}>{t("orders.waiting", { time: mins >= 60 ? t("orders.duration.hm", { h: Math.floor(mins / 60), m: mins % 60 }) : t("orders.duration.m", { m: mins }) })}</span>
  }
  if (live && order.outForDeliveryAt) return <span className={cls("neutral")}>{t("orders.outForDelivery")}</span>
  if (live && !isNew && pickup?.slot) return <SlotTimer plain start={pickup.slot.start} end={pickup.slot.end} />
  if (isNew && order.dueAt) {
    const secs = Math.floor((new Date(order.dueAt).getTime() - tick) / 1000)
    if (secs < 0) { const m = Math.max(1, Math.floor(-secs / 60)); return <span className={cls("destructive")}>{t("orders.due.overdue", { time: t("orders.duration.m", { m }) })}</span> }
    return <span className={cls("warning")}>{t("orders.acceptIn", { time: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` })}</span>
  }
  if (live && order.dueAt) return <span className={cls("neutral")}>{t("orders.readyBy", { time: clock(order.dueAt, locale) })}</span>
  return <span className={cls("neutral")}>{t(`orders.status.${order.status}`)}</span>
}
