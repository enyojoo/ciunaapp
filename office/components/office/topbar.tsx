"use client"

import * as React from "react"

/** The two places in the top bar a page fills: its title (start) and its actions (end). OfficeDashboard card. */
export interface TopbarSlots { title: HTMLElement | null; actions: HTMLElement | null }
export const TopbarContext = React.createContext<TopbarSlots>({ title: null, actions: null })
export const useTopbar = () => React.useContext(TopbarContext)

/** True from 1024px, where the sidebar shows and the title sits in the top bar. */
export function useWide() {
  const [wide, setWide] = React.useState(false)
  React.useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px)")
    const on = () => setWide(q.matches)
    on()
    q.addEventListener("change", on)
    return () => q.removeEventListener("change", on)
  }, [])
  return wide
}
