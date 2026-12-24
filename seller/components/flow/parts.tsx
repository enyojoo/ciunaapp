"use client"
import * as React from "react"
import Link from "next/link"
import { Icon, cn } from "@ciuna/ui-web"
import { Flag } from "@/components/region-language"

export type IconName = React.ComponentProps<typeof Icon>["name"]

/** Design System v2 cn-sticky: white bar, hairline on top, optional centred note, buttons share the row. Fixed on phones outside the shell, sticky above the bottom nav inside it, an inline plate from 768px. */
export function StickyBar({ note, shell, stack, children, className }: { note?: React.ReactNode; shell?: boolean; stack?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "z-30 bg-white px-4 pb-3.5 pt-3 shadow-[0_-1px_0_var(--hairline)] md:rounded-[20px] md:shadow-none",
        stack ? "md:bg-transparent md:px-0" : "md:flex md:items-center md:justify-between md:gap-4",
        shell ? "sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 md:bottom-0 md:mx-0" : "fixed inset-x-0 bottom-0 pb-[calc(14px+env(safe-area-inset-bottom))] md:static md:mt-6",
        className,
      )}
    >
      {note ? <p className={cn("mb-2 text-center text-[13px] font-medium leading-[18px] text-ink-2", !stack && "md:mb-0 md:text-left")}>{note}</p> : null}
      <div className={cn("flex flex-wrap items-center gap-3 [&>*]:grow", !stack && "md:ml-auto md:[&>*]:grow-0")}>{children}</div>
    </div>
  )
}

/** Eyebrow title, white plate radius 20 with hairline dividers, optional footer line (cn-group-*). */
export function Group({ title, footer, children, className }: { title?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title ? <h2 className="px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2">{title}</h2> : null}
      <div className="divide-y divide-hairline overflow-hidden rounded-[20px] bg-white">{children}</div>
      {footer ? <p className="px-4 pt-2 text-[13px] leading-[18px] text-ink-2">{footer}</p> : null}
    </section>
  )
}

/** List row (cn-row): optional 40px icon tile, title and meta, then a value, badge, trailing control or chevron. */
export function Row({ icon, tint, title, meta, value, badge, trail, chevron, href, onClick, disabled, className }: { icon?: IconName; tint?: [string, string]; title: React.ReactNode; meta?: React.ReactNode; value?: React.ReactNode; badge?: React.ReactNode; trail?: React.ReactNode; chevron?: boolean; href?: string; onClick?: () => void; disabled?: boolean; className?: string }) {
  const body = (
    <>
      {icon ? <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", !tint && "bg-plate-quiet text-ink")} style={tint ? { background: tint[0], color: tint[1] } : undefined}><Icon name={icon} size={20} /></span> : null}
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-base font-semibold leading-[22px] text-ink">{title}</span>
        {meta ? <span className="block text-[13px] font-medium leading-[18px] text-ink-2">{meta}</span> : null}
      </span>
      {value ? <span className="shrink-0 text-[15px] font-semibold tabular-nums text-ink">{value}</span> : null}
      {badge}
      {trail}
      {chevron ? <Icon name="chevron" size={20} className="text-subtle" /> : null}
    </>
  )
  const cls = cn("flex min-h-14 w-full items-center gap-3 px-4 py-2.5", (href || onClick) && "outline-none hover:bg-plate-quiet/60 focus-visible:bg-plate-quiet", disabled && "opacity-60", className)
  if (href) return <Link href={href} className={cls}>{body}</Link>
  if (onClick) return <button type="button" onClick={onClick} disabled={disabled} className={cls}>{body}</button>
  return <div className={cls}>{body}</div>
}

/** Row in a Group that holds a Field. */
export function FieldRow({ children }: { children: React.ReactNode }) {
  return <div className="p-2.5">{children}</div>
}

/** Input with a leading icon or text prefix inside the box, like cn-field-box. Pass the Input's own props. */
export function BoxedInput({ icon, prefix, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { icon?: IconName; prefix?: string }) {
  return (
    <div className="relative">
      {icon ? <Icon name={icon} size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2" /> : null}
      {prefix ? <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-ink">{prefix}</span> : null}
      <input
        {...props}
        className={cn("h-12 w-full rounded-[14px] border border-input-edge bg-white pr-3.5 text-base text-ink outline-none transition-shadow placeholder:text-subtle focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary-tint disabled:bg-neutral-surface", icon ? "pl-11" : prefix ? "pl-[3.1rem]" : "pl-3.5", className)}
      />
    </div>
  )
}

/** Big title block: 28/34 bold h1 and a 15px quiet line (H1 in the cards). */
export function Heading({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-[28px] font-bold leading-[34px] text-ink">{title}</h1>
      {subtitle ? <p className="mt-1.5 text-[15px] font-medium leading-[22px] text-ink-2">{subtitle}</p> : null}
    </div>
  )
}

/** Selectable tile with a 48px line-coloured icon (cn-choice). */
export function ChoiceTile({ icon, line, title, body, need, selected, onSelect }: { icon: IconName; line: "food" | "mart" | "experts"; title: string; body: string; need?: string; selected: boolean; onSelect: () => void }) {
  const tint = { food: ["#FFEFD9", "#8A3B00"], mart: ["#E4F4E9", "#14532D"], experts: ["#EFE7FF", "#4C1D95"] }[line]
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onSelect} className={cn("flex w-full gap-3.5 rounded-[20px] border-[1.5px] bg-white p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", selected ? "border-ink" : "border-hairline")}>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl" style={{ background: tint[0], color: tint[1] }}><Icon name={icon} size={24} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold leading-[22px] text-ink">{title}</span>
        <span className="mb-1.5 mt-0.5 block text-[13px] font-medium leading-[18px] text-ink-2">{body}</span>
        {need ? <span className="block text-[13px] font-medium leading-[18px] text-ink">{need}</span> : null}
      </span>
    </button>
  )
}

/** Selected-tile row used for verification tiers (cn-pay): icon tile, title, meta, radio. */
export function PayTile({ icon, title, meta, selected, disabled, onSelect }: { icon: IconName; title: string; meta: string; selected: boolean; disabled?: boolean; onSelect: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={selected} disabled={disabled} onClick={onSelect} className={cn("flex min-h-16 w-full items-center gap-3 rounded-[14px] border-[1.5px] bg-white px-4 py-2.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60", selected ? "border-ink" : "border-hairline")}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-plate-quiet"><Icon name={icon} size={20} /></span>
      <span className="min-w-0 flex-1"><span className="block text-base font-semibold leading-[22px] text-ink">{title}</span><span className="block text-[13px] font-medium leading-[18px] text-ink-2">{meta}</span></span>
      <span className={cn("flex size-[22px] shrink-0 items-center justify-center rounded-full border-2", selected ? "border-ink bg-ink" : "border-input-edge")} aria-hidden>{selected ? <span className="size-2 rounded-full bg-white" /> : null}</span>
    </button>
  )
}

/** Design Header "back": a 40px round chevron button. Not shown as a bar; the page title is the h1. */
export function BackButton({ href, onClick, label }: { href?: string; onClick?: () => void; label: string }) {
  const cls = "-ml-2 inline-flex size-10 items-center justify-center rounded-full text-ink outline-none hover:bg-plate-quiet focus-visible:ring-2 focus-visible:ring-ring"
  const icon = <Icon name="back" size={22} />
  return href ? <Link href={href} aria-label={label} className={cls}>{icon}</Link> : <button type="button" onClick={onClick} aria-label={label} className={cls}>{icon}</button>
}

/** Small eyebrow label above a control (cn-eyebrow / cn-fieldlabel). */
export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 mt-1 text-[13px] font-semibold text-ink">{children}</p>
}

/** Regional-indicator flag for a two-letter country code. */
export const flagOf = (code: string) => (code.length === 2 ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : "")

/** A field that looks like cn-field-box with a flag and a chevron; the native select sits invisibly on top so the system picker is used. */
export function SelectField({ label, value, options, onChange, hint, disabled, flag }: { label: string; value: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void; hint?: string; disabled?: boolean; flag?: boolean }) {
  const id = React.useId()
  const current = options.find((o) => o.value === value)
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold leading-[18px] text-ink">{label}</label>
      <div className={cn("relative flex h-12 items-center gap-2 rounded-[14px] border border-input-edge bg-white px-3.5 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary-tint", disabled && "bg-neutral-surface")}>
        {flag ? <Flag code={value} size={20} /> : null}
        <span className="min-w-0 flex-1 break-words text-base text-ink">{current?.label ?? value}</span>
        <Icon name="down" size={16} className="text-ink-2" />
        <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed">
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
      {hint ? <p className="mt-1.5 text-[13px] leading-[18px] text-ink-2">{hint}</p> : null}
    </div>
  )
}

/** Row whose title is the current choice and whose native select covers the row (design ListRow with a picker). */
export function SelectRow({ icon, flagCode, title, meta, shown, value, options, onChange }: { icon?: IconName; flagCode?: string; shown?: string; title: React.ReactNode; meta?: React.ReactNode; value: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <Row icon={icon} title={title} meta={meta} value={shown} chevron className="pointer-events-none" trail={flagCode ? <Flag code={flagCode} className="order-first" /> : undefined} />
      <select aria-label={typeof title === "string" ? title : undefined} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}
