import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { AppState, Platform } from "react-native"
import { useTranslation } from "react-i18next"
import { useLocalSearchParams, useRouter } from "expo-router"
import { BitbankerKycSheet } from "@/components/bitbanker-kyc-sheet"
import { useToast } from "@/components/toast-provider"
import { useAuth } from "@/lib/auth-context"
import { consumeSendReturnPath, setSendReturnPath } from "@/lib/send-return-path"
import { useBitbankerKycBridge } from "@/lib/use-bitbanker-kyc-bridge"

const POLL_MS = 8000

export type BitbankerKycBridgeHandle = {
  startVerification: () => Promise<void>
}

/**
 * Web: opens the verification window. It must be called straight from a tap: a browser only allows a window the person asked
 * for, so it cannot wait for the session request to finish. It opens blank and the page is pointed at the link afterwards.
 */
function openVerificationWindow(url = ""): Window | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null
  const w = 480
  const h = Math.min(760, window.screen?.availHeight ? window.screen.availHeight - 80 : 760)
  const left = Math.max(0, Math.round((window.screen?.width ?? w) / 2 - w / 2))
  const top = Math.max(0, Math.round(((window.screen?.availHeight ?? h) - h) / 2))
  try {
    return window.open(url, "ciuna-kyc", `popup=yes,width=${w},height=${h},left=${left},top=${top}`)
  } catch {
    return null
  }
}

type BitbankerKycBridgeProps = {
  /** The page's button. `canContinue` is true while a started check can still be finished on its link. */
  renderTrigger?: (props: { onPress: () => void; loading: boolean; label: string; canContinue: boolean }) => ReactNode
  /** The check moved on (started, accepted, not accepted). */
  onStatusChange?: () => void
}

/** Starts the partner's identity check and follows it until there is an answer. Draws no text of its own. */
export const BitbankerKycBridge = forwardRef<BitbankerKycBridgeHandle, BitbankerKycBridgeProps>(
  function BitbankerKycBridge(
    { renderTrigger, onStatusChange },
    ref,
  ) {
    const { t } = useTranslation("app")
    const router = useRouter()
    const params = useLocalSearchParams<{ returnTo?: string }>()
    const { user, profile } = useAuth()
    const email = profile?.email ?? user?.email ?? ""
    const { showError } = useToast()
    const { state, loading, error, refresh, startSession } = useBitbankerKycBridge()
    const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
    const lastErrorToastRef = useRef<string | null>(null)
    const [hostedUrl, setHostedUrl] = useState<string | null>(null)
    const [sheetOpen, setSheetOpen] = useState(false)
    // Web only: the verification window the tap opened, whether it was blocked, and whether the person closed it.
    const popupRef = useRef<Window | null>(null)
    const [popupBlocked, setPopupBlocked] = useState(false)
    const [partnerOpened, setPartnerOpened] = useState(false)
    const [partnerClosed, setPartnerClosed] = useState(false)

    useEffect(() => {
      if (!error || loading) {
        if (!error) lastErrorToastRef.current = null
        return
      }
      if (lastErrorToastRef.current === error) return
      lastErrorToastRef.current = error
      showError(error)
    }, [error, loading, showError])

    useEffect(() => {
      if (params.returnTo === "send") {
        void setSendReturnPath("/send")
      }
      void refresh()
    }, [params.returnTo, refresh])

    useEffect(() => {
      const sub = AppState.addEventListener("change", (next) => {
        if (next === "active") {
          void refresh({ poll: true })
        }
      })
      return () => sub.remove()
    }, [refresh])

    const stopPoll = useCallback(() => {
      if (pollRef.current) {
        clearInterval(pollRef.current)
        pollRef.current = null
      }
    }, [])

    const startPoll = useCallback(() => {
      stopPoll()
      pollRef.current = setInterval(() => {
        void refresh({ poll: true })
      }, POLL_MS)
    }, [refresh, stopPoll])

    const closeSheet = useCallback(() => {
      setSheetOpen(false)
      setPartnerClosed(false)
    }, [])

    // Web: when the person closes the verification window, check the result straight away instead of waiting for the next poll.
    useEffect(() => {
      if (Platform.OS !== "web" || !sheetOpen) return
      const id = setInterval(() => {
        const w = popupRef.current
        if (w && w.closed) {
          popupRef.current = null
          setPartnerClosed(true)
          void refresh({ poll: true })
        }
      }, 1000)
      return () => clearInterval(id)
    }, [sheetOpen, refresh])

    const openHosted = useCallback(
      async (url: string, paymentUrl: string | null) => {
        if (paymentUrl) {
          await refresh({ poll: true })
          router.replace("/send" as never)
          return
        }
        setHostedUrl(url)
        setSheetOpen(true)
        if (Platform.OS === "web") {
          const w = popupRef.current
          if (w && !w.closed) {
            w.location.href = url
            setPartnerOpened(true)
            setPopupBlocked(false)
          }
        }
        startPoll()
        void refresh({ poll: true })
      },
      [refresh, router, startPoll],
    )

    // `loading` also covers the quiet session fetch on open and when the app returns to the foreground. The button spins
    // only while the shopper's own tap is being handled, so the screen never opens with a spinning CTA.
    const [starting, setStarting] = useState(false)
    const startVerification = useCallback(
      async (opts?: { gesture?: boolean }) => {
        setStarting(true)
        setPartnerClosed(false)
        // Web, straight from the tap: open the window now (before any await) so the browser allows it.
        if (opts?.gesture && Platform.OS === "web") {
          const w = openVerificationWindow()
          popupRef.current = w
          setPopupBlocked(!w)
        }
        try {
          const session = state?.session
          if (session?.kycUrl && new Date(session.expiresAt).getTime() > Date.now()) {
            await openHosted(session.kycUrl, session.paymentUrl)
            return
          }
          const created = await startSession(email)
          await openHosted(created.kycUrl, created.paymentUrl)
        } catch (e) {
          // The session failed: do not leave an empty window behind.
          if (popupRef.current && !popupRef.current.closed) popupRef.current.close()
          popupRef.current = null
          throw e
        } finally {
          setStarting(false)
        }
      },
      [email, openHosted, startSession, state?.session],
    )

    /** Web: open or reopen the window from the sheet's button (a tap, so it is allowed). */
    const openPartnerWindow = useCallback(() => {
      if (!hostedUrl) return
      const existing = popupRef.current
      if (existing && !existing.closed) {
        existing.focus()
        return
      }
      const w = openVerificationWindow(hostedUrl)
      popupRef.current = w
      setPopupBlocked(!w)
      setPartnerOpened(Boolean(w))
      setPartnerClosed(false)
    }, [hostedUrl])

    useImperativeHandle(ref, () => ({ startVerification: () => startVerification({ gesture: true }) }), [startVerification])

    useEffect(() => {
      if (state?.eligibility.isVerifiedForSbp) {
        stopPoll()
        setSheetOpen(false)
        setHostedUrl(null)
        void (async () => {
          const returnPath = (await consumeSendReturnPath()) ?? (params.returnTo === "send" ? "/send" : null)
          if (returnPath) {
            router.replace(returnPath as never)
          }
        })()
      }
    }, [state?.eligibility.isVerifiedForSbp, params.returnTo, router, stopPoll])

    // While the partner is checking, keep asking, so the page updates by itself. An answer stops it.
    const checkStatus = state?.eligibility.status
    useEffect(() => {
      if (!checkStatus) return
      onStatusChange?.()
      if (checkStatus === "checking" && !pollRef.current) startPoll()
      if (checkStatus === "not_verified" && !sheetOpen) stopPoll()
    }, [checkStatus, onStatusChange, sheetOpen, startPoll, stopPoll])

    useEffect(() => () => stopPoll(), [stopPoll])

    const hasActiveSession =
      state?.session?.kycUrl && new Date(state.session.expiresAt).getTime() > Date.now()

    const primaryLabel = hasActiveSession
      ? t("verification.kycBridge.continueCta", { defaultValue: "Continue verification" })
      : state?.eligibility.status === "not_verified"
        ? t("verification.kycBridge.retryCta", { defaultValue: "Start again" })
        : t("verification.kycBridge.verifyCta", { defaultValue: "Start verification" })

    const trigger =
      renderTrigger?.({
        onPress: () => void startVerification({ gesture: true }).catch(() => {}),
        loading: starting,
        label: primaryLabel,
        canContinue: Boolean(hasActiveSession),
      }) ?? null

    return (
      <>
        {trigger}

        <BitbankerKycSheet
          visible={sheetOpen && Boolean(hostedUrl)}
          url={hostedUrl ?? ""}
          waitingForPartner={Boolean(sheetOpen && !state?.eligibility.isVerifiedForSbp)}
          onOpenPartner={Platform.OS === "web" ? openPartnerWindow : undefined}
          partnerOpened={partnerOpened}
          partnerClosed={partnerClosed}
          popupBlocked={popupBlocked}
          onRefreshStatus={() => void refresh({ poll: true })}
          onClose={() => {
            closeSheet()
            void refresh({ poll: true })
          }}
        />
      </>
    )
  },
)
