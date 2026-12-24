"use client"
import * as React from "react"
import { useT } from "@/lib/i18n"
import { alertsOn, chime, unlockSound } from "@/lib/order-alerts"

const REPEAT_MS = 2 * 60_000

/**
 * New orders and booking requests ring at once and then every two minutes until each one is accepted or rejected.
 * Works while Seller is open in a tab; a hidden tab also gets a browser notification when the person allowed them.
 */
export function useOrderAlerts(live: boolean, waiting: number) {
  const { t } = useT()
  const seen = React.useRef(0)
  const ring = React.useRef(() => {})
  ring.current = () => {
    if (!alertsOn()) return
    chime()
    if (document.visibilityState === "hidden" && typeof Notification !== "undefined" && Notification.permission === "granted") {
      // Some mobile browsers only allow notifications from a service worker; the sound still plays there.
      try { new Notification(t("alerts.waiting", { count: waiting }), { tag: "ciuna-new-orders" }) } catch {}
    }
  }

  // Browsers only allow sound after the person has touched the page once.
  React.useEffect(() => {
    window.addEventListener("pointerdown", unlockSound)
    window.addEventListener("keydown", unlockSound)
    return () => { window.removeEventListener("pointerdown", unlockSound); window.removeEventListener("keydown", unlockSound) }
  }, [])

  React.useEffect(() => {
    if (!live) return
    if (waiting > seen.current) ring.current()
    seen.current = waiting
  }, [live, waiting])

  const any = live && waiting > 0
  React.useEffect(() => {
    if (!any) return
    const id = window.setInterval(() => ring.current(), REPEAT_MS)
    return () => window.clearInterval(id)
  }, [any])
}
