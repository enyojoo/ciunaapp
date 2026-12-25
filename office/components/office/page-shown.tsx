"use client"

import { createContext, useContext, useEffect, useRef } from "react"

/** False while a kept page is loaded but another one is on screen (kept-pages.tsx). True everywhere else. */
export const PageShown = createContext(true)

/** The same, readable from a timer: a page that is not on screen does not need to poll. */
export function usePageShownRef() {
  const shown = useContext(PageShown)
  const ref = useRef(shown)
  ref.current = shown
  return ref
}

const FRESH_MS = 10_000

/** Runs `refresh` when the page comes back on screen, unless it was loaded moments ago. What is shown stays meanwhile. */
export function useOnReturn(refresh: () => unknown) {
  const shown = useContext(PageShown)
  const latest = useRef(refresh)
  latest.current = refresh
  const was = useRef(shown)
  const at = useRef(Date.now())
  useEffect(() => {
    if (shown && !was.current && Date.now() - at.current > FRESH_MS) {
      at.current = Date.now()
      void latest.current()
    }
    was.current = shown
  }, [shown])
}
