"use client"
import * as React from "react"
import Link from "next/link"
import { ArrowLeft } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"

/**
 * The right-hand pane of the support page (and a full-screen view on phones): back, title, status, a body that scrolls, and a footer that stays put.
 * Same frame as a Messages conversation.
 */
export function PaneShell({ title, subtitle, badge, action, scrollRef, onScroll, children, footer }: {
  title: string
  subtitle?: string
  badge?: React.ReactNode
  action?: React.ReactNode
  scrollRef?: React.Ref<HTMLDivElement>
  onScroll?: () => void
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  const { t } = useT()
  return (
    <div className="flex flex-col max-md:fixed max-md:inset-0 max-md:z-[60] max-md:bg-background md:h-full md:rounded-[20px] md:bg-white md:p-4">
      <header className="flex shrink-0 items-center gap-1 border-b border-hairline bg-white px-1.5 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden">
        <Link href="/support" aria-label={t("action.back")} className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink outline-none hover:bg-plate-quiet focus-visible:ring-[3px] focus-visible:ring-ring/50"><ArrowLeft className="size-5" aria-hidden /></Link>
        <div className="ml-1 min-w-0 flex-1">
          <p className="min-w-0 break-words text-base font-bold leading-5 text-ink">{title}</p>
          {subtitle ? <p className="min-w-0 break-words text-xs font-medium text-ink-2">{subtitle}</p> : null}
        </div>
        <span className="max-[430px]:hidden">{badge}</span>
        {action}
      </header>
      <div className="mb-3 hidden shrink-0 items-center gap-3 md:flex">
        <div className="min-w-0 flex-1">
          <h2 className="min-w-0 break-words text-xl font-bold tracking-tight text-ink">{title}</h2>
          {subtitle ? <p className="min-w-0 break-words text-[13px] font-medium text-ink-2">{subtitle}</p> : null}
        </div>
        {badge}
        {action}
      </div>
      <div ref={scrollRef} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-0 md:py-0 md:pr-1">{children}</div>
      {footer ? <div className="shrink-0 bg-background px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-1px_0_var(--hairline)] md:bg-transparent md:px-0 md:pb-0 md:pt-3 md:shadow-none">{footer}</div> : null}
    </div>
  )
}
