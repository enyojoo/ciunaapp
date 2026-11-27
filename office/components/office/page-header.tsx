import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * The top of every Office page: one title style, an optional line under it, and the page's actions on the right
 * (they wrap under the title on narrow screens). Pages put it first inside their `space-y-6` root; the layout supplies
 * the page padding and width.
 */
export function PageHeader({ title, description, actions, className }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-3", className)}>
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description ? <p className="max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}
