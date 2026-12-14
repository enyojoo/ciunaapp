"use client"
import * as React from "react"

/** From 768px the element fills the window below its own top edge, so the page itself never scrolls and inner panes do. Phones keep natural height. */
export function useFillHeight<T extends HTMLElement = HTMLDivElement>(bottom = 24, min = 420) {
  const ref = React.useRef<T>(null)
  const [height, setHeight] = React.useState<number | undefined>(undefined)
  React.useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current
      if (!el) return
      setHeight(window.innerWidth >= 768 ? Math.max(min, Math.round(window.innerHeight - el.getBoundingClientRect().top - bottom)) : undefined)
    }
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [bottom, min])
  return { ref, style: height ? { height } : undefined }
}
