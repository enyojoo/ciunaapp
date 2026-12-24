import * as React from "react"
import { Check, Clock, Minus, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type StatusTone = "success" | "warning" | "destructive" | "neutral"

const TONE: Record<StatusTone, { cls: string; Icon: typeof Check }> = {
  success: { cls: "bg-success-surface text-success-text", Icon: Check },
  warning: { cls: "bg-warning-surface text-warning-text", Icon: Clock },
  destructive: { cls: "bg-destructive-surface text-destructive-text", Icon: X },
  neutral: { cls: "bg-neutral-surface text-neutral-text", Icon: Minus },
}

/** The tone a set of surface classes stands for, for badges that still pick colours by class. */
export function toneOf(className = ""): StatusTone | null {
  return (Object.keys(TONE) as StatusTone[]).find((k) => className.includes(`bg-${k}-surface`)) ?? null
}

/** One status vocabulary across Ciuna (design card StatusBadge): always a word and an icon, never orange. */
export function StatusBadge({ tone, children, className }: { tone: StatusTone; children: React.ReactNode; className?: string }) {
  const { cls, Icon } = TONE[tone]
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", cls, className)}>
      <Icon className="size-3 shrink-0" aria-hidden />
      {children}
    </span>
  )
}
