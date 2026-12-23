"use client"
import * as React from "react"
import Link from "next/link"
import { cn } from "@ciuna/ui-web"

/*
 * The one list-of-records pattern: a full-width table from 768px (list rows on phones), where a row
 * opens the record in a sheet from the right.
 */
export const th = "whitespace-nowrap border-b border-hairline bg-background px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-[.04em] text-ink-2 lg:px-3.5"
export const td = "border-b border-hairline px-3 py-[11px] align-middle lg:px-3.5"

export function TableShell({ label, className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("w-full overflow-x-auto rounded-[20px] border border-hairline bg-white", className)}>
      <table aria-label={label} className="w-full border-collapse text-[13px] font-medium leading-[18px]">{children}</table>
    </div>
  )
}

/** A whole row opens the record. Clicks on its own controls, and inside dialogs they raise, are left alone. */
export function TableRow({ onOpen, className, children }: { onOpen: () => void; className?: string; children: React.ReactNode }) {
  return (
    <tr
      onClick={(e) => {
        const el = e.target as Element
        if (!e.currentTarget.contains(el) || el.closest("a,button,input,select,textarea,label")) return
        onOpen()
      }}
      className={cn("cursor-pointer transition-colors hover:bg-plate-quiet/60 [&:last-child>td]:border-b-0", className)}
    >
      {children}
    </tr>
  )
}

/** The row's name: keyboard way into the sheet, and a real link for "open in a new tab" when a full page exists. */
export function RecordLink({ href, onOpen, className, children }: { href: string; onOpen: () => void; className?: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onOpen() }}
      className={cn("rounded-md font-semibold text-ink outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
    >
      {children}
    </Link>
  )
}

/** "Open full page" link for the sheet header. */
export function FullPageLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-semibold text-primary-text outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">{children}</Link>
}
