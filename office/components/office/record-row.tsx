"use client"

import * as React from "react"
import { TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

const CONTROLS = "a,button,input,select,textarea,label,[role=checkbox],[role=switch]"

/**
 * A table row that opens its record: click, Enter or Space. Controls inside the row keep their own behaviour, and
 * events from menus or dialogs portalled out of the row are ignored.
 */
export function RecordRow({ onOpen, className, ...props }: React.HTMLAttributes<HTMLTableRowElement> & { onOpen: () => void }) {
  return (
    <TableRow
      {...props}
      tabIndex={0}
      aria-haspopup="dialog"
      className={cn("cursor-pointer focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", className)}
      onClick={(e) => {
        const target = e.target as Element
        if (!e.currentTarget.contains(target)) return
        const control = target.closest(CONTROLS)
        if (control && e.currentTarget.contains(control)) return
        e.currentTarget.focus()
        onOpen()
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return
        e.preventDefault()
        onOpen()
      }}
    />
  )
}
