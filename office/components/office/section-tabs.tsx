"use client"

import { useEffect, useRef } from "react"
import { navEntryFor } from "@/lib/office-nav"
import { usePermissions } from "@/lib/permissions"
import { CountBadge } from "@/components/office/count-badge"
import { openKeptPage } from "@/components/office/kept-pages"
import { cn } from "@/lib/utils"
import { t } from "@/lib/i18n"

export const tabId = (href: string) => href.slice(1).replace(/\//g, "-")

/**
 * The tabs of one sidebar entry. All of them stay loaded, so switching is instant; the address changes too, so a tab can
 * be linked to and survives a reload. Underlined, because filters inside a page are pills.
 */
export function SectionTabs({ pathname }: { pathname: string }) {
  const { ready, can } = usePermissions()
  const list = useRef<HTMLDivElement>(null)
  // On a narrow screen the open tab may start outside the row.
  useEffect(() => { list.current?.querySelector(`#tab-${tabId(pathname)}`)?.scrollIntoView({ block: "nearest", inline: "nearest" }) }, [pathname])
  const entry = navEntryFor(pathname)
  const pages = entry?.item.pages.filter((p) => !ready || can(p.permission)) ?? []
  if (!entry || pages.length < 2) return null
  const move = (e: React.KeyboardEvent) => {
    const at = pages.findIndex((p) => p.href === pathname)
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? pages.length - 1 : null
    if (to === null) return
    e.preventDefault()
    const next = pages[(to + pages.length) % pages.length]!
    openKeptPage(next.href)
    list.current?.querySelector<HTMLElement>(`#tab-${tabId(next.href)}`)?.focus()
  }
  return (
    <div ref={list} role="tablist" aria-label={t(entry.item.name)} data-testid="section-tabs" onKeyDown={move} className="mb-4 flex gap-6 overflow-x-auto border-b">
      {pages.map((p) => {
        const on = p.href === pathname
        return (
          <button
            key={p.href}
            id={`tab-${tabId(p.href)}`}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={on ? `panel-${tabId(p.href)}` : undefined}
            tabIndex={on ? 0 : -1}
            onClick={() => openKeptPage(p.href)}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              on ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(p.name)}
            {p.queue ? <CountBadge queues={[p.queue]} /> : null}
          </button>
        )
      })}
    </div>
  )
}
