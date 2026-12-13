"use client"
import * as React from "react"
import Link from "next/link"
import { Skeleton, cn } from "@ciuna/ui-web"

/** The design StatTile (cn-stat): a quiet label, one big value, and a delta in words. The delta renders only when the API supplies one. */
export function StatTile({ label, value, delta, href, loading, className }: {
  label: string
  value: React.ReactNode
  delta?: { direction: "up" | "down"; text: string } | null
  href?: string
  loading?: boolean
  className?: string
}) {
  const body = (
    <div className={cn("flex h-full flex-col gap-1 rounded-[20px] bg-white p-4", className)}>
      <span className="text-[13px] font-medium leading-[18px] text-ink-2">{label}</span>
      {loading ? (
        <div className="space-y-2 pt-1" aria-hidden><Skeleton className="h-7 w-16" /><Skeleton className="h-3.5 w-24" /></div>
      ) : (
        <>
          <span className="text-[28px] font-bold leading-[34px] tracking-[-0.01em] tabular-nums text-ink">{value}</span>
          {delta ? <span className={cn("text-[13px] font-semibold", delta.direction === "up" ? "text-success-text" : "text-destructive-text")}>{delta.text}</span> : null}
        </>
      )}
    </div>
  )
  return href ? <Link href={href} className="block rounded-[20px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">{body}</Link> : body
}
