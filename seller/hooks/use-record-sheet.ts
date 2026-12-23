"use client"
import * as React from "react"
import { useSearchParams } from "next/navigation"

/**
 * Which record the right-hand sheet shows, kept in the URL (`?open=<id>`) so it can be linked and the
 * browser's Back button closes the full-screen sheet on phones. The caller needs a Suspense boundary.
 */
export function useRecordSheet(key = "open") {
  const id = useSearchParams().get(key)
  const pushed = React.useRef(false)
  const url = (value: string | null) => {
    const next = new URL(window.location.href)
    if (value) next.searchParams.set(key, value)
    else next.searchParams.delete(key)
    return next.pathname + next.search + next.hash
  }
  const open = (value: string) => {
    if (id) window.history.replaceState(null, "", url(value))
    else {
      pushed.current = true
      window.history.pushState(null, "", url(value))
    }
  }
  const close = () => {
    if (pushed.current) {
      pushed.current = false
      window.history.back()
    } else window.history.replaceState(null, "", url(null))
  }
  React.useEffect(() => { if (!id) pushed.current = false }, [id])
  return { id, open, close }
}
