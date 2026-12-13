"use client"
import * as React from "react"
import Link from "next/link"
import { ArrowLeft, ChevronRight, cn } from "@ciuna/ui-web"

/* Design System v2 list pieces (cn-group, cn-row, cn-pay, cn-hero, cn-stat) for the money, reviews, alerts and team pages. */

/** Back to the parent screen: the round raised button the design puts before a sub-page title. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="inline-flex size-10 items-center justify-center rounded-full bg-white text-ink shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <ArrowLeft className="size-5" aria-hidden />
    </Link>
  )
}

/** Uppercase caption, white plate with hairline-divided rows, optional footnote. */
export function Group({ title, footer, className, children }: { title?: string; footer?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={className}>
      {title ? <h2 className="px-4 pb-2 text-xs font-semibold uppercase leading-4 tracking-[0.04em] text-ink-2">{title}</h2> : null}
      <div className="overflow-hidden rounded-[20px] bg-white">{children}</div>
      {footer ? <p className="px-4 pt-2 text-[13px] leading-[18px] text-ink-2">{footer}</p> : null}
    </section>
  )
}

export function IconTile({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span aria-hidden className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-plate-quiet text-ink [&_svg]:size-5", className)}>{children}</span>
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name.trim().split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?"
  return <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full bg-plate-quiet font-bold text-ink" style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>{initials}</span>
}

interface RowProps {
  icon?: React.ReactNode
  lead?: React.ReactNode
  title: React.ReactNode
  meta?: React.ReactNode
  value?: React.ReactNode
  /** Right-hand slot under the value (badge, status). */
  badge?: React.ReactNode
  trail?: React.ReactNode
  chevron?: boolean
  href?: string
  onClick?: () => void
  className?: string
}

/** A 56px row: icon or lead, title and meta, value, badge or trailing control, optional chevron. A divider sits above every row but the first. */
export function ListRow({ icon, lead, title, meta, value, badge, trail, chevron, href, onClick, className }: RowProps) {
  const inner = (
    <>
      {lead ?? (icon ? <IconTile>{icon}</IconTile> : null)}
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-base font-semibold leading-[22px] text-ink">{title}</span>
        {meta ? <span className="block text-[13px] font-medium leading-[18px] text-ink-2">{meta}</span> : null}
      </span>
      {value !== undefined || badge ? (
        <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
          {value !== undefined ? <span className="text-[15px] font-semibold tabular-nums text-ink">{value}</span> : null}
          {badge}
        </span>
      ) : null}
      {trail}
      {chevron ? <ChevronRight className="size-5 shrink-0 text-subtle" aria-hidden /> : null}
    </>
  )
  const cls = cn(
    "relative flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none before:absolute before:right-0 before:top-0 before:h-px before:bg-hairline first:before:hidden",
    icon || lead ? "before:left-[68px]" : "before:left-4",
    (href || onClick) && "transition-colors hover:bg-plate-quiet/60 focus-visible:bg-plate-quiet/60",
    className,
  )
  if (href) return <Link href={href} className={cls}>{inner}</Link>
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>
  return <div className={cls}>{inner}</div>
}

/** A selectable choice: icon, title, meta and a radio. Selected is an ink outline. */
export function PayRow({ icon, title, meta, selected, onClick, trail, disabled, className }: { icon: React.ReactNode; title: React.ReactNode; meta?: React.ReactNode; selected?: boolean; onClick?: () => void; trail?: React.ReactNode; disabled?: boolean; className?: string }) {
  return (
    <div className={cn("flex min-h-16 items-center rounded-[14px] border-[1.5px] bg-white pr-4", selected ? "border-ink" : "border-hairline", className)}>
      <button type="button" role="radio" aria-checked={Boolean(selected)} disabled={disabled || !onClick} onClick={onClick} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-[14px] py-2.5 pl-4 pr-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default">
        <IconTile>{icon}</IconTile>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-[22px] text-ink">{title}</span>
          {meta ? <span className="block text-[13px] font-medium leading-[18px] text-ink-2">{meta}</span> : null}
        </span>
        <span aria-hidden className={cn("flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px]", selected ? "border-ink bg-ink text-white" : "border-input-edge")}>
          {selected ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : null}
        </span>
      </button>
      {trail ? <div className="ml-1 flex shrink-0 items-center gap-1">{trail}</div> : null}
    </div>
  )
}

/** Dark hero surface: caption, the figure, and whatever sits under it. One per screen. */
export function Hero({ eyebrow, children, className }: { eyebrow: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-[28px] bg-[#171A22] p-5 text-white", className)}>
      <p className="mb-2 text-xs font-semibold uppercase leading-4 tracking-[0.04em] text-[#C5CAD6]">{eyebrow}</p>
      {children}
    </div>
  )
}

/** White tile with a caption, a 28px figure and an optional delta. */
export function Stat({ label, value, delta, className, children }: { label: string; value?: React.ReactNode; delta?: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-[20px] bg-white p-4", className)}>
      <p className="text-[13px] font-medium leading-[18px] text-ink-2">{label}</p>
      {value !== undefined ? <p className="text-[28px] font-bold leading-[34px] tracking-[-0.01em] tabular-nums text-ink">{value}</p> : null}
      {delta ? <p className="text-[13px] font-semibold text-success-text">{delta}</p> : null}
      {children}
    </div>
  )
}

/** Pinned action bar: above the bottom nav on phones, inline from 768px. */
export function StickyBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(5.35rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 bg-white px-4 py-3 shadow-[0_-1px_0_var(--hairline)] md:static md:mt-2 md:bg-transparent md:p-0 md:shadow-none">
      {children}
    </div>
  )
}

/** Quiet note line with a leading icon (cn-banner). */
export function Note({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return <div className="flex items-center gap-2.5 rounded-[14px] bg-neutral-surface px-4 py-2.5 text-[13px] font-semibold text-neutral-text [&_svg]:size-4 [&_svg]:shrink-0">{icon}{children}</div>
}
