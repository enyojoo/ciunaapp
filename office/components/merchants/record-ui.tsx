import * as React from "react"
import { REGIONS } from "@/lib/regions"
import { cn } from "@/lib/utils"
import { t } from "@/lib/i18n"

/** Small pieces shared by the record sheets and lists, as drawn on the Office design cards. */

/** A translated sentence with elements in it: rich(t("Status: {status}"), { status: <Badge /> }). */
export function rich(text: string, parts: Record<string, React.ReactNode>) {
  return text.split(/\{(\w+)\}/g).map((s, i) => <React.Fragment key={i}>{i % 2 ? parts[s] : s}</React.Fragment>)
}

/** Footer and decision buttons share the width equally. */
export const BLOCK = "h-12 flex-1 basis-32"
export const DANGER_QUIET = "bg-destructive-surface text-destructive-text hover:bg-destructive-surface/70 hover:text-destructive-text"

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h3 className={cn("text-xs font-semibold uppercase tracking-wide text-muted-foreground", className)}>{children}</h3>
}

/** A titled group of rows inside a sheet or panel. */
export function Group({ title, children, className }: { title?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-1", className)}>
      {title ? <Eyebrow>{title}</Eyebrow> : null}
      <div className="divide-y">{children}</div>
    </section>
  )
}

/** Label on the left, value on the right. */
export function Fact({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 text-sm">
      <span className="font-semibold text-foreground">{label}</span>
      <span className="min-w-0 break-words text-right font-semibold tabular-nums">{children || "-"}</span>
    </div>
  )
}

/** A title with a line under it and, at the end, a badge or control. */
export function Item({ title, meta, end }: { title: React.ReactNode; meta?: React.ReactNode; end?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <div className="break-words text-sm font-semibold">{title}</div>
        {meta ? <div className="break-words text-xs text-muted-foreground">{meta}</div> : null}
      </div>
      {end ? <div className="shrink-0">{end}</div> : null}
    </div>
  )
}

/** Sheet title with the record's status at the far end. */
export function TitleWithStatus({ title, status }: { title: React.ReactNode; status?: React.ReactNode }) {
  return (
    <span className="flex flex-wrap items-center justify-between gap-2">
      <span className="min-w-0 break-words">{title}</span>
      {status}
    </span>
  )
}

/** A country as its flag (when we have the picture) and name. */
export function Country({ code }: { code?: string | null }) {
  if (!code) return <span className="text-muted-foreground">-</span>
  const region = REGIONS.find((r) => r.code === code)
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      {region ? <img src={region.flag} alt="" className="size-4 rounded-full object-cover" /> : null}
      {region ? t(region.name) : code}
    </span>
  )
}
