import * as React from "react"
import { cn } from "@/lib/utils"

/** Nothing to show yet: say what this list is for and, when there is one, what to do next. Replaces bare "No X yet." lines. */
export function EmptyState({ icon: Icon, title, hint, action, className }: { icon?: React.ComponentType<{ className?: string }>; title: string; hint?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-6 py-12 text-center", className)}>
      {Icon ? (
        <span className="mb-2 flex size-[72px] items-center justify-center rounded-[24px] bg-muted text-muted-foreground">
          <Icon className="size-8" aria-hidden />
        </span>
      ) : null}
      <p className="text-lg font-semibold text-foreground">{title}</p>
      {hint ? <p className="max-w-sm text-sm text-muted-foreground">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}
