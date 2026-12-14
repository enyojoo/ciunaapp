"use client"
import * as React from "react"

/**
 * One shared clock for every timer on screen. All timers read the same value and change on the same wall-clock second, so a board of
 * countdowns updates in one paint instead of each card ticking at its own moment. Stops while the tab is hidden.
 */
const listeners = new Set<() => void>()
let now = Date.now()
let timer: ReturnType<typeof setTimeout> | null = null

function schedule() {
  if (timer || listeners.size === 0) return
  timer = setTimeout(() => {
    timer = null
    now = Date.now()
    listeners.forEach((l) => l())
    schedule()
  }, 1000 - (Date.now() % 1000))
}
function subscribe(cb: () => void) {
  listeners.add(cb)
  now = Date.now()
  schedule()
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0 && timer) { clearTimeout(timer); timer = null }
  }
}

/** Current time, updating every second (or every `stepMs` for slow timers, still on the shared second). */
export function useNow(stepMs = 1000): number {
  const t = React.useSyncExternalStore(subscribe, () => now, () => 0)
  // Slow timers (minutes) only change their output when the rounded value changes: React skips the re-render when the text is equal.
  return stepMs <= 1000 ? t : Math.floor(t / stepMs) * stepMs
}
