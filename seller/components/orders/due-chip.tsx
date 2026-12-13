"use client"
import * as React from "react"
import { Timer } from "@ciuna/ui-web"
import { DueTimer, minutesUntil, cn, type DueTimerLabels } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"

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
export function SlotTimer({ start, end, size = "sm", className }: { start: string | null | undefined; end?: string | null; size?: "sm" | "md"; className?: string }) {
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
  return (
    <span data-state={warn ? "warning" : "running"} className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 font-semibold", size === "md" ? "h-9 text-sm" : "h-7 text-xs", warn ? "border-warning-text/30 bg-warning-surface text-warning-text" : "border-hairline bg-white text-ink", className)}>
      <Timer className={size === "md" ? "size-4" : "size-3.5"} aria-hidden />
      {text}
    </span>
  )
}
