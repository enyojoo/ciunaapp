"use client"

import * as React from "react"
import Link from "next/link"
import { Check, ChevronRight } from "lucide-react"
import { countryService } from "@/lib/country-service"
import { cn } from "@/lib/utils"
import { t, tn } from "@/lib/i18n"

/** Pieces shared by the record screens (Users, KYC, Compliance, Transactions design cards). */

export function Chips<T extends string>({ label, items, value, onChange }: { label: string; items: ReadonlyArray<{ value: T; label: string }>; value: T | null; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full flex-wrap gap-2">
      {items.map((c) => (
        <button
          key={c.value}
          type="button"
          aria-pressed={value === c.value}
          onClick={() => onChange(c.value)}
          className={cn(
            "h-9 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            value === c.value ? "border-ink bg-ink text-white" : "bg-card text-foreground hover:bg-muted",
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  )
}

/** Label on the left, value on the right, hairline between rows. */
export function Rows({ className, ...props }: React.HTMLAttributes<HTMLDListElement>) {
  return <dl className={cn("divide-y", className)} {...props} />
}
export function Row({ label, children, meta }: { label: React.ReactNode; children?: React.ReactNode; meta?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="min-w-0 text-[15px] font-semibold">
        {label}
        {meta ? <span className="block break-words text-[13px] font-normal text-muted-foreground">{meta}</span> : null}
      </dt>
      <dd className="min-w-0 break-words text-right text-[15px] font-semibold tabular-nums">{children}</dd>
    </div>
  )
}

export function GroupTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</h3>
}

/** An action or destination in a list: icon square, label, chevron. */
export function ActionRow({ icon: Icon, label, meta, danger, href, onClick, disabled }: { icon?: React.ComponentType<{ className?: string }>; label: string; meta?: React.ReactNode; danger?: boolean; href?: string; onClick?: () => void; disabled?: boolean }) {
  const cls = "flex w-full items-center gap-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
  const body = (
    <>
      {Icon ? <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><Icon className="size-4" /></span> : null}
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[15px] font-semibold", danger && "text-destructive-text")}>{label}</span>
        {meta ? <span className="block break-words text-[13px] text-muted-foreground">{meta}</span> : null}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </>
  )
  if (href) return <Link href={href} className={cls}>{body}</Link>
  return <button type="button" className={cls} onClick={onClick} disabled={disabled}>{body}</button>
}

export function Initials({ name, className }: { name: string; className?: string }) {
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?"
  return <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-tint text-sm font-bold text-primary-text", className)}>{letters}</span>
}

let names: Map<string, string> | null = null
/** Country names by two-letter code, loaded once. */
export function useCountryName() {
  const [, setReady] = React.useState(!!names)
  React.useEffect(() => {
    if (names) return
    void countryService.getAll().then((list) => {
      names = new Map(list.map((c: { code: string; name: string }) => [c.code, c.name]))
      setReady(true)
    })
  }, [])
  return (code?: string | null) => (code ? names?.get(code.toUpperCase()) ?? code.toUpperCase() : "")
}

/** Flag image and country name; a code without artwork shows the name alone. */
export function Country({ code, name }: { code?: string | null; name: string }) {
  if (!code) return <span className="text-muted-foreground">{t("Not set")}</span>
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={code} src={`/flags/${code.toLowerCase()}.svg`} alt="" className="size-4 rounded-full object-cover" onError={(e) => { e.currentTarget.style.display = "none" }} />
      {name}
    </span>
  )
}

export type Step = { title: string; meta?: React.ReactNode; state: "done" | "now" | "todo" }
export function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol>
      {steps.map((s, i) => (
        <li key={i} className="relative flex gap-3 pb-4 last:pb-0" aria-current={s.state === "now" ? "step" : undefined}>
          {i < steps.length - 1 ? <span aria-hidden className={cn("absolute bottom-0 left-[10px] top-[22px] w-0.5", s.state === "done" ? "bg-success" : "bg-border")} /> : null}
          <span aria-hidden className={cn("flex size-[22px] shrink-0 items-center justify-center rounded-full", s.state === "done" ? "bg-success text-white" : s.state === "now" ? "border-2 border-primary bg-card" : "border-2 border-input-edge bg-card")}>
            {s.state === "done" ? <Check className="size-3.5" /> : null}
          </span>
          <span className="min-w-0">
            <span className={cn("block text-sm", s.state === "todo" ? "text-muted-foreground" : "font-semibold")}>{s.title}</span>
            {s.meta ? <span className="block break-words text-[13px] text-muted-foreground">{s.meta}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  )
}

export function ago(iso: string): string {
  const min = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (min < 60) return t("{n} min", { n: min })
  if (min < 48 * 60) return t("{n} h", { n: Math.floor(min / 60) })
  return tn(Math.floor(min / 1440), "{n} days", "{n} days", { n: Math.floor(min / 1440) })
}
