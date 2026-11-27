import { useCallback, useEffect, useRef, useState } from "react"
import type { PickupSlot } from "@ciuna/shared"
import { apiFetch } from "./api"

type State = { slots: PickupSlot[]; timeZone: string; loading: boolean; error: boolean }

/**
 * The bookable times of one pickup point. Never cached: another buyer can take the last place at any moment.
 * `reloadKey` changes when the list must be fetched again (the time was just taken).
 */
export function usePickupSlots(opts: { vendorSlug?: string; line: "food" | "mart" | string; pointId?: string; enabled: boolean; reloadKey?: number }) {
  const { vendorSlug, line, pointId, enabled, reloadKey } = opts
  const [state, setState] = useState<State>({ slots: [], timeZone: "", loading: false, error: false })
  const [manual, setManual] = useState(0)
  const request = useRef(0),
    shownFor = useRef("")
  useEffect(() => {
    if (!enabled || !pointId) return
    if (!vendorSlug) {
      setState({ slots: [], timeZone: "", loading: false, error: true })
      return
    }
    const version = ++request.current
    // Another point's times are not this point's: clear them. A reload of the same point keeps the list until the new one arrives.
    const scope = `${vendorSlug}:${pointId}`
    const same = shownFor.current === scope
    shownFor.current = scope
    setState((s) => ({ slots: same ? s.slots : [], timeZone: same ? s.timeZone : "", loading: true, error: false }))
    apiFetch(`/api/hub/vendors/${encodeURIComponent(vendorSlug)}/pickup-slots?service_line=${encodeURIComponent(line)}&point=${encodeURIComponent(pointId)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("PICKUP_SLOTS")
        return (await r.json()) as { slots?: PickupSlot[]; timeZone?: string }
      })
      .then((d) => {
        if (version === request.current) setState({ slots: d.slots || [], timeZone: d.timeZone || "", loading: false, error: false })
      })
      .catch(() => {
        if (version === request.current) setState({ slots: [], timeZone: "", loading: false, error: true })
      })
    return () => {
      request.current++
    }
  }, [vendorSlug, line, pointId, enabled, reloadKey, manual])
  const reload = useCallback(() => setManual((n) => n + 1), [])
  return { ...state, reload }
}
