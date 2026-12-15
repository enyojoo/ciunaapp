/**
 * Expo web: YooKassa Checkout.js + gateway poll (same UX as Next.js web inline widget).
 */

import { useCallback, useEffect, useId, useRef, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { fetchWithAuth } from "@/lib/api"
import { OnlinePaySkeleton } from "@/components/online-pay-skeleton"
import { colors, type as typeSize } from "@/lib/theme"

const WIDGET_SCRIPT_SRC = "https://yookassa.ru/checkout-widget/v1/checkout-widget.js"
const POLL_INTERVAL_MS = 3000
const POLL_TIMEOUT_MS = 120000

/** Checkout.js logs an iframe-resizer upgrade note and sets a retired iframe attribute. Neither affects payment. */
const WIDGET_NOISE = ["iframe-resizer", "Iframe-Resizer", "IFRAME-RESIZER", "allowpaymentrequest", "Allow attribute will take precedence"]

function quietWidgetNoise() {
  const w = window as Window & { __ciunaWidgetNoise?: boolean }
  if (w.__ciunaWidgetNoise) return
  w.__ciunaWidgetNoise = true
  const noise = (args: unknown[]) => args.some((a) => typeof a === "string" && WIDGET_NOISE.some((s) => a.includes(s)))
  for (const method of ["log", "info", "warn"] as const) {
    const original = console[method].bind(console)
    console[method] = (...args: unknown[]) => {
      if (!noise(args)) original(...args)
    }
  }
}

type GatewayState = {
  transactionId: string
  status: string
  confirmationToken: string | null
  amount: number
  currency: string
}

declare global {
  interface Window {
    YooMoneyCheckoutWidget?: new (opts: Record<string, unknown>) => {
      render: (elementId: string) => void
      on: (event: string, cb: () => void) => void
      destroy?: () => void
    }
  }
}

/** Chrome paints this inside the frame when yoomoney.ru resets the connection. A live payment frame is cross-origin and throws. */
function paymentFrameFailed(frame: HTMLIFrameElement): boolean {
  try {
    const href = frame.contentWindow?.location?.href || ""
    if (!href || href === "about:blank") return false
    if (href.startsWith("chrome-error:") || href.includes("chromewebdata")) return true
    const text = frame.contentDocument?.body?.innerText || ""
    return /unexpectedly closed the connection|refused to connect/i.test(text)
  } catch {
    return false
  }
}

function loadWidgetScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"))
  quietWidgetNoise()
  if (window.YooMoneyCheckoutWidget) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${WIDGET_SCRIPT_SRC}"]`)
    if (existing) {
      existing.addEventListener("load", () => resolve())
      existing.addEventListener("error", () => reject(new Error("widget script failed to load")))
      return
    }
    const script = document.createElement("script")
    script.src = WIDGET_SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("widget script failed to load"))
    document.head.appendChild(script)
  })
}

/** Warm the Checkout.js script before the confirmation token is ready. */
export function prefetchYooKassaWidgetScript() {
  if (typeof window === "undefined") return
  void loadWidgetScript().catch(() => {})
}

export function YooKassaCheckoutWidget({
  transactionId,
  confirmationToken: initialToken,
  onCompleted,
  onFailed,
  onRetry,
}: {
  transactionId: string
  confirmationToken?: string | null
  onCompleted?: (transactionId: string) => void
  onFailed?: (message: string) => void
  /** Asks the parent for a fresh payment attempt (a new token); shown as Try again after a failure. */
  onRetry?: () => void
}) {
  const { t } = useTranslation("app")
  const reactId = useId().replace(/:/g, "")
  const containerId = `yookassa-widget-${reactId}`
  const hostRef = useRef<HTMLDivElement | null>(null)

  const [error, setError] = useState<string | null>(null)
  const [widgetReady, setWidgetReady] = useState(false)
  const [done, setDone] = useState(false)
  /** The form said success; we wait for the gateway to confirm before calling the order paid. */
  const [confirming, setConfirming] = useState(false)
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const pollDeadline = useRef(0)
  const widgetRef = useRef<{ destroy?: () => void } | null>(null)
  const completedRef = useRef(false)

  const stopPolling = useCallback(() => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current)
      pollTimer.current = null
    }
  }, [])

  const fetchGateway = useCallback(async (): Promise<GatewayState | null> => {
    try {
      const res = await fetchWithAuth(`/api/hub/checkout/gateway/${encodeURIComponent(transactionId)}`)
      if (!res.ok) return null
      return (await res.json()) as GatewayState
    } catch {
      return null
    }
  }, [transactionId])

  const finishCompleted = useCallback(
    (id: string) => {
      if (completedRef.current) return
      completedRef.current = true
      stopPolling()
      setDone(true)
      onCompleted?.(id)
    },
    [onCompleted, stopPolling],
  )

  const startPolling = useCallback(() => {
    stopPolling()
    pollDeadline.current = Date.now() + POLL_TIMEOUT_MS
    pollTimer.current = setInterval(async () => {
      const data = await fetchGateway()
      if (data && (data.status === "completed" || data.status === "processing")) {
        finishCompleted(data.transactionId)
      } else if (data && data.status === "failed") {
        stopPolling()
        const msg = t("hub.pay.failed", { defaultValue: "Payment failed. Please try again." })
        setError(msg)
        onFailed?.(msg)
      } else if (Date.now() > pollDeadline.current) {
        stopPolling()
      }
    }, POLL_INTERVAL_MS)
  }, [fetchGateway, finishCompleted, onFailed, stopPolling, t])

  useEffect(() => {
    if (!transactionId || typeof document === "undefined") return
    let cancelled = false
    completedRef.current = false
    setError(null)
    setConfirming(false)

    ;(async () => {
      try {
        const [gateway] = await Promise.all([
          fetchGateway().catch(() => null),
          loadWidgetScript(),
        ])
        if (cancelled) return
        if (gateway && (gateway.status === "completed" || gateway.status === "processing")) {
          finishCompleted(gateway.transactionId)
          return
        }
        const token = initialToken || gateway?.confirmationToken || null
        if (!token) {
          const msg = t("hub.pay.missingToken", { defaultValue: "This payment link has expired." })
          setError(msg)
          onFailed?.(msg)
          return
        }
        const host = hostRef.current
        if (!host) throw new Error("no host")
        host.innerHTML = ""
        const mount = document.createElement("div")
        mount.id = containerId
        mount.style.width = "100%"
        mount.style.maxWidth = "100%"
        mount.style.minWidth = "0"
        mount.style.boxSizing = "border-box"
        mount.style.overflow = "hidden"
        host.appendChild(mount)

        // Width only. Height is owned by the widget's resizer; clamping every child clips the form.
        const styleId = `${containerId}-fit`
        if (!document.getElementById(styleId)) {
          const style = document.createElement("style")
          style.id = styleId
          style.textContent = `
            #${containerId} { width: 100%; min-width: 0; }
            #${containerId} iframe { width: 100% !important; border: 0; }
          `
          document.head.appendChild(style)
        }

        const Widget = window.YooMoneyCheckoutWidget
        if (!Widget) throw new Error("widget unavailable")
        const fail = (expired = false) => {
          const msg = expired
            ? t("hub.pay.missingToken", { defaultValue: "This payment link has expired." })
            : t("hub.pay.widgetError", { defaultValue: "Payment could not be started." })
          setError(msg)
          onFailed?.(msg)
        }
        const widget = new Widget({
          confirmation_token: token,
          return_url: `${window.location.origin}${window.location.pathname}`,
          customization: {
            colors: {
              background: colors.surface,
              control_primary: colors.primary,
              control_primary_content: colors.onPrimary,
              control_secondary: colors.paper,
              text: colors.text,
              border: colors.border,
            },
          },
          error_callback: (code?: unknown) => {
            fail(code === "token_expired" || code === "invalid_token" || code === "token_required")
          },
        })
        widgetRef.current = widget
        widget.render(containerId)
        mount.querySelector("iframe")?.addEventListener("load", () => {
          const frame = mount.querySelector("iframe")
          if (cancelled || !frame || !paymentFrameFailed(frame)) return
          fail()
        })
        widget.on("success", () => {
          setConfirming(true)
          startPolling()
        })
        widget.on("fail", () => {
          const msg = t("hub.pay.failed", { defaultValue: "Payment failed. Please try again." })
          setError(msg)
          onFailed?.(msg)
        })
        setWidgetReady(true)
        startPolling()
      } catch {
        if (!cancelled) {
          const msg = t("hub.pay.widgetError", { defaultValue: "Payment could not be started." })
          setError(msg)
          onFailed?.(msg)
        }
      }
    })()

    return () => {
      cancelled = true
      stopPolling()
      try {
        widgetRef.current?.destroy?.()
      } catch {
        // ignore
      }
      widgetRef.current = null
      if (hostRef.current) hostRef.current.innerHTML = ""
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactionId, initialToken])

  if (error) {
    return (
      <View style={styles.boxError}>
        <Text style={styles.errorTitle}>{t("hub.pay.didNotGoThrough", { defaultValue: "Payment did not go through" })}</Text>
        <Text style={styles.errorText}>{error}</Text>
        <Text style={styles.errorText}>{t("hub.pay.notCharged", { defaultValue: "You were not charged." })}</Text>
        {onRetry ? <Button label={t("hub.pay.tryAgain", { defaultValue: "Try again" })} onPress={onRetry} /> : null}
      </View>
    )
  }

  if (done) {
    return (
      <View style={styles.boxOk}>
        <Text style={styles.okText}>{t("hub.pay.success", { defaultValue: "Payment received." })}</Text>
      </View>
    )
  }

  // Confirming: the form accepted the payment, the bank and gateway are still settling it. Skeleton, a plain line, and
  // an instruction not to pay again. Never a blank form that invites a second payment.
  if (confirming) {
    return (
      <View style={styles.confirm} accessibilityLiveRegion="polite">
        <OnlinePaySkeleton />
        <Text style={styles.confirmTitle}>{t("hub.pay.confirming", { defaultValue: "Confirming your payment" })}</Text>
        <Text style={styles.confirmBody}>{t("hub.pay.confirmingBody", { defaultValue: "This usually takes a few seconds. Please do not pay again." })}</Text>
      </View>
    )
  }

  return (
    <View style={styles.wrap}>
      {!widgetReady ? (
        <View style={styles.skeletonLayer}>
          <OnlinePaySkeleton />
        </View>
      ) : null}
      <View ref={hostRef as never} style={styles.host} collapsable={false} />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    minHeight: 280,
    position: "relative",
    alignSelf: "stretch",
  },
  skeletonLayer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    zIndex: 1,
    backgroundColor: colors.surface,
  },
  host: {
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    minHeight: 280,
    alignSelf: "stretch",
  },
  confirm: { gap: 8, alignItems: "center" },
  confirmTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.text, textAlign: "center" },
  confirmBody: { fontSize: typeSize.meta, color: colors.muted, textAlign: "center" },
  boxError: {
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.dangerSurface,
  },
  errorTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.text, textAlign: "center" },
  errorText: { fontSize: typeSize.meta, color: colors.dangerText, textAlign: "center" },
  boxOk: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.successSurface,
  },
  okText: { fontSize: typeSize.meta, color: colors.successText, textAlign: "center" },
})
