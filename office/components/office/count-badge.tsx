"use client"

import { useQueues, type QueueKey } from "@/lib/office-queues"
import { cn } from "@/lib/utils"
import { t } from "@/lib/i18n"

/** Open work in one or more queues added up; amber when any of it is over its target time. Nothing when there is none. */
export function CountBadge({ queues: keys, className }: { queues: QueueKey[]; className?: string }) {
  const { queues, ready } = useQueues()
  const open = keys.flatMap((k) => (queues[k] && !queues[k]!.unavailable ? [queues[k]!] : []))
  const count = open.reduce((n, q) => n + q.count, 0)
  if (!ready || count === 0) return null
  const late = open.reduce((n, q) => n + (q.over_sla ?? 0), 0)
  return (
    <span
      data-testid={`count-${keys.join("-")}`}
      aria-label={late ? t("{n} waiting, {late} over target", { n: count, late }) : t("{n} waiting", { n: count })}
      className={cn("inline-flex min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold leading-5 tabular-nums", late ? "bg-warning-surface text-warning-text" : "bg-primary text-primary-foreground", className)}
    >
      {count > 99 ? "99+" : count}
    </span>
  )
}
