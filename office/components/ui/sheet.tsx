"use client"

import { t } from "@/lib/i18n"
import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import { PageShown } from "@/components/office/page-shown"
import { DialogOverlay } from "@/components/ui/dialog"

const WIDTH = { md: "sm:max-w-xl", lg: "sm:max-w-3xl", xl: "sm:max-w-4xl" } as const

/** Keeps the record on screen while the sheet slides out: returns the last value that was not empty. */
export function useLastValue<T>(value: T | null | undefined): T | null {
  const last = React.useRef<T | null>(value ?? null)
  if (value != null) last.current = value
  return value ?? last.current
}

export interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  /** Actions, pinned below the scrolling body. */
  footer?: React.ReactNode
  size?: keyof typeof WIDTH
  /** Extra classes for the scrolling body. */
  bodyClassName?: string
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>
  children: React.ReactNode
}

/**
 * A record in a sheet from the right: the page stays dimmed behind it, the body scrolls and the actions stay at the
 * bottom. Close or Escape returns focus to whatever opened it. Full width on small screens.
 */
export function Sheet({ open, onOpenChange, title, description, footer, size = "md", bodyClassName, onKeyDown, children }: SheetProps) {
  // A sheet closes with its page when the page is left, and is there again on return.
  const shown = React.useContext(PageShown)
  const opener = React.useRef<HTMLElement | null>(null)
  return (
    <DialogPrimitive.Root open={open && shown} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          data-sheet=""
          onKeyDown={onKeyDown}
          onOpenAutoFocus={(e) => {
            opener.current = document.activeElement as HTMLElement | null
            // focus the sheet itself, so a long record opens at its top and no field grabs the keyboard
            e.preventDefault()
            ;(e.currentTarget as HTMLElement | null)?.focus()
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            if (opener.current?.isConnected) opener.current.focus()
          }}
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex h-dvh w-full flex-col border-l bg-card shadow-sheet outline-none duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right",
            WIDTH[size],
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4">
            <div className="min-w-0 space-y-1">
              <DialogPrimitive.Title className="break-words text-lg font-semibold leading-tight">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="break-words text-sm text-muted-foreground">{description}</DialogPrimitive.Description> : null}
            </div>
            <DialogPrimitive.Close className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <X className="size-4" aria-hidden />
              <span className="sr-only">{t("Close")}</span>
            </DialogPrimitive.Close>
          </div>
          <div className={cn("min-h-0 flex-1 overflow-y-auto px-5 py-4", bodyClassName)}>{children}</div>
          {footer ? <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-5 py-3">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
