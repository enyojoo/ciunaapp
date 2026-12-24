import * as React from "react"
import { cn } from "@/lib/utils"

/** A white plate with a hairline and an optional title row, as on the Office design cards. */
export function Panel({ title, aside, className, children, ...props }: Omit<React.HTMLAttributes<HTMLElement>, "title"> & { title?: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5", className)} {...props}>
      {title || aside ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title ? <h2 className="text-base font-semibold text-foreground">{title}</h2> : <span />}
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  )
}

/** Two panels side by side from 1280px (list and detail, chart and list); stacked below that. */
export function Split({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("grid items-start gap-4 xl:grid-cols-[1.3fr_1fr]", className)} {...props} />
}
