"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { useTopbar, useWide } from "@/components/office/topbar"
import { PageShown } from "@/components/office/page-shown"
import { cn } from "@/lib/utils"

/**
 * The top of every Office page. From 1024px the title and actions sit in the top bar beside search, as on the
 * OfficeDashboard card; on smaller screens they stay at the top of the page. Pages put it first inside their root.
 */
export function PageHeader({ title, description, actions, className }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  const slots = useTopbar()
  const wide = useWide()
  const shown = React.useContext(PageShown)
  const heading = <h1 className="text-2xl font-bold tracking-tight text-foreground lg:min-w-0 lg:break-words lg:text-[22px]">{title}</h1>
  const buttons = actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null
  const about = description ? <p className="max-w-2xl text-[15px] text-muted-foreground">{description}</p> : null

  if (wide && slots.title && slots.actions) {
    return (
      <>
        {shown ? createPortal(heading, slots.title) : null}
        {shown ? createPortal(buttons, slots.actions) : null}
        {about ? <header className={className}>{about}</header> : null}
      </>
    )
  }
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-3", className)}>
      <div className="min-w-0 space-y-1">
        {heading}
        {about}
      </div>
      {buttons}
    </header>
  )
}
