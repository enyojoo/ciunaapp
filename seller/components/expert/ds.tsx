"use client"
import * as React from "react"
import Link from "next/link"
import { ChevronRight, cn } from "@ciuna/ui-web"

/** Design system Group: an eyebrow title over a white plate (radius 20) whose rows are divided by an inset hairline. */
export function Group({ title, foot, children, className }: { title?: React.ReactNode; foot?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title ? <h2 className="px-4 pb-2 text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2">{title}</h2> : null}
      <div className="overflow-hidden rounded-[20px] bg-white [&>*+*]:before:absolute [&>*+*]:before:inset-x-4 [&>*+*]:before:top-0 [&>*+*]:before:h-px [&>*+*]:before:bg-hairline">{children}</div>
      {foot ? <p className="px-4 pt-2 text-[13px] leading-[18px] text-ink-2">{foot}</p> : null}
    </section>
  )
}

/** Design system list row: optional lead, title and meta, then a value or badge. Pass `href` to make the whole row a link. */
export function Row({ href, onClick, lead, title, meta, value, badge, chevron, stack, className, children, ariaCurrent }: {
  href?: string
  onClick?: () => void
  lead?: React.ReactNode
  title: React.ReactNode
  meta?: React.ReactNode
  value?: React.ReactNode
  badge?: React.ReactNode
  chevron?: boolean
  /** Column layout for rows that carry actions under the text. */
  stack?: boolean
  className?: string
  children?: React.ReactNode
  ariaCurrent?: boolean
}) {
  const text = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block min-w-0 break-words text-base font-semibold leading-[22px] text-ink">{title}</span>
        {meta ? <span className={cn("block text-[13px] font-medium leading-[18px] text-ink-2", typeof meta === "string" && "min-w-0 break-words")}>{meta}</span> : null}
      </span>
      {value != null || badge ? (
        <span className="flex flex-none flex-col items-end gap-0.5 text-right">
          {value != null ? <span className="text-[15px] font-semibold tabular-nums text-ink">{value}</span> : null}
          {badge}
        </span>
      ) : null}
      {chevron ? <ChevronRight className="size-5 flex-none text-subtle" aria-hidden /> : null}
    </>
  )
  const base = "relative flex min-h-14 items-center gap-3 px-4 py-2.5"
  if (stack) {
    return (
      <div className={cn(base, "flex-col items-stretch gap-2 p-4", className)}>
        {href ? <Link href={href} className="flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">{text}</Link> : <div className="flex min-w-0 items-center gap-3">{text}</div>}
        {children}
      </div>
    )
  }
  if (onClick) return <button type="button" onClick={onClick} className={cn(base, "w-full text-left outline-none transition-colors hover:bg-plate-quiet/60 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50", className)}>{text}</button>
  if (href) return <Link href={href} aria-current={ariaCurrent ? "page" : undefined} className={cn(base, "outline-none transition-colors hover:bg-plate-quiet/60 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50", className)}>{text}</Link>
  return <div className={cn(base, className)}>{text}</div>
}

/** Short customer name as the design shows it: "Chidi Eze" becomes "Chidi E.". */
export function shortName(name: string | null | undefined, fallback: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return fallback
  if (parts.length === 1) return parts[0]
  return `${parts[0]} ${[...parts[parts.length - 1]][0]}.`
}

const HUES = ["#FFE3D1", "#E3EDFF", "#E4F4E9", "#EFE7FF", "#FFE3EA", "#DCF3F0"]

/** Monogram avatar on one of six soft hues chosen from the name. */
export function Avatar({ name, size = 40, square }: { name?: string | null; size?: number; square?: boolean }) {
  const n = name || "?"
  const init = n.split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? "").join("").toUpperCase()
  return (
    <span aria-hidden className={cn("inline-flex flex-none items-center justify-center font-bold text-ink", square ? "rounded-[10px]" : "rounded-full")} style={{ width: size, height: size, fontSize: size * 0.38, background: HUES[(n.charCodeAt(0) + n.length) % HUES.length] }}>{init}</span>
  )
}

/** The one dark surface (hero, 28px corners, 20px padding) for the state that matters. */
export function HeroCard({ eyebrow, children }: { eyebrow?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-hero p-5 text-white">
      {eyebrow ? <p className="mb-2 text-xs font-semibold uppercase tracking-[.04em] text-on-hero-2">{eyebrow}</p> : null}
      {children}
    </div>
  )
}

/** 40px quiet square that holds a row's icon. */
export function RowIcon({ children }: { children: React.ReactNode }) {
  return <span aria-hidden className="inline-flex size-10 flex-none items-center justify-center rounded-xl bg-plate-quiet text-ink">{children}</span>
}
