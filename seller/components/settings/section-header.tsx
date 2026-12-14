"use client"
import * as React from "react"
import { PageHeader } from "@ciuna/ui-web"

const Embedded = React.createContext(false)
export const SettingsEmbed = Embedded.Provider

/**
 * The heading of a settings section. Inside the Settings tabs it is a quiet section title with its action on the right;
 * a section that is also a page of its own (Availability) gets the normal page header.
 */
export function SectionHeader({ title, description, action, back }: { title: string; description?: string; action?: React.ReactNode; back?: React.ReactNode }) {
  const embedded = React.useContext(Embedded)
  if (!embedded) return <PageHeader title={title} description={description} action={action} back={back} />
  return (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold leading-6 tracking-tight text-ink">{title}</h2>
        {description ? <p className="mt-0.5 text-[15px] leading-[22px] text-ink-2">{description}</p> : null}
      </div>
      {action ? <div className="flex-none">{action}</div> : null}
    </header>
  )
}
