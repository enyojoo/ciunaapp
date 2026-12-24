import * as React from "react"
import { cn } from "@/lib/utils"

/** A label, a large tabular number and an optional delta or note (design card StatTile). `alert` marks what needs attention. */
export function StatTile({ label, value, delta, down, alert, className }: { label: string; value: React.ReactNode; delta?: string | null; down?: boolean; alert?: boolean; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 rounded-2xl p-4", alert ? "bg-primary-tint" : "bg-card", className)}>
      <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
      <p className="whitespace-nowrap text-[22px] font-bold leading-[34px] tabular-nums xl:text-[28px]" title={typeof value === "string" ? value : undefined}>{value}</p>
      {delta !== undefined ? <p className={cn("min-h-[18px] text-[13px] font-semibold", down ? "text-destructive-text" : "text-success-text")}>{delta}</p> : null}
    </div>
  )
}
