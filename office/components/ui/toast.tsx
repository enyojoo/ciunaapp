"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { CircleCheck } from "lucide-react"

const SHOW_MS = 4000

/**
 * The design's toast: an ink pill at the foot of the screen that confirms an action and goes away by itself. Failures
 * stay where they happened, in their own destructive message, so nothing that needs a decision disappears.
 */
export function Toast({ message }: { message?: string | null }) {
  const [shown, setShown] = React.useState<string | null>(null)
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])
  React.useEffect(() => {
    setShown(message || null)
    if (!message) return
    const id = setTimeout(() => setShown(null), SHOW_MS)
    return () => clearTimeout(id)
  }, [message])

  if (!mounted) return null
  // The live region stays in place so a message is announced when it arrives, also over an open sheet.
  return createPortal(
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center px-4">
      {shown ? (
        <p className="flex max-w-md items-center gap-2 rounded-3xl bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          {shown}
        </p>
      ) : null}
    </div>,
    document.body,
  )
}
