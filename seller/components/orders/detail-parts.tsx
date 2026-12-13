"use client"
import * as React from "react"
import Link from "next/link"
import { ChevronRight, cn } from "@ciuna/ui-web"

/** Design Group: an eyebrow title over a white plate (radius 20) whose rows are split by hairlines. */
export function Group({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title ? <h2 className="px-4 pb-2 text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2">{title}</h2> : null}
      <div className="overflow-hidden rounded-[20px] bg-white [&>*+*]:border-t [&>*+*]:border-hairline">{children}</div>
    </section>
  )
}

/** Design ListRow: optional 40px icon tile, 16px title, 13px meta, value on the right, chevron when it goes somewhere. */
export function Row({ icon, title, meta, value, href, external, onClick, danger, children }: { icon?: React.ReactNode; title: React.ReactNode; meta?: React.ReactNode; value?: React.ReactNode; href?: string; external?: boolean; onClick?: () => void; danger?: boolean; children?: React.ReactNode }) {
  const inner = (
    <>
      {icon ? <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-plate-quiet text-ink [&_svg]:size-5">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className={cn("block text-base font-semibold leading-[22px]", danger ? "text-destructive-text" : "text-ink")}>{title}</span>
        {meta ? <span className="block text-[13px] font-medium leading-[18px] text-ink-2">{meta}</span> : null}
        {children}
      </span>
      {value != null ? <span className="flex-none text-[15px] font-semibold tabular-nums text-ink">{value}</span> : null}
      {href || onClick ? <ChevronRight className="size-4 flex-none text-ink-2" aria-hidden /> : null}
    </>
  )
  const cls = "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left"
  if (href && (href.startsWith("tel:") || href.startsWith("mailto:") || external)) return <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={cn(cls, "outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50")}>{inner}</a>
  if (href) return <Link href={href} className={cn(cls, "outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50")}>{inner}</Link>
  if (onClick) return <button type="button" onClick={onClick} className={cn(cls, "outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50")}>{inner}</button>
  return <div className={cls}>{inner}</div>
}
