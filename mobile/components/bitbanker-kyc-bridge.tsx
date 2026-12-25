import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { AppState, Platform, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { useLocalSearchParams, useRouter } from "expo-router"
import { Check } from "@/components/ui/line-icons"
import { Icon } from "@/components/ui/icon"
import { PrimaryButton } from "@/components/primary-button"
import { BitbankerKycSheet } from "@/components/bitbanker-kyc-sheet"
import { useToast } from "@/components/toast-provider"
import { useAuth } from "@/lib/auth-context"
import { consumeSendReturnPath, setSendReturnPath } from "@/lib/send-return-path"
import { useBitbankerKycBridge } from "@/lib/use-bitbanker-kyc-bridge"
import { colors, type as typeSize } from "@/lib/theme"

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
  /** No inline copy/buttons — only hosted sheet + polling (verification hub). */
  ui?: "full" | "minimal"
  /** Hub: custom primary control; receives label that reflects continue vs start. */
  renderTrigger?: (props: { onPress: () => void; loading: boolean; label: string }) => ReactNode
  onVerified?: () => void
}

export const BitbankerKycBridge = forwardRef<BitbankerKycBridgeHandle, BitbankerKycBridgeProps>(
  function BitbankerKycBridge(
    { ui = "full", renderTrigger, onVerified },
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
        onVerified?.()
        void (async () => {
          const returnPath = (await consumeSendReturnPath()) ?? (params.returnTo === "send" ? "/send" : null)
          if (returnPath) {
            router.replace(returnPath as never)
          }
        })()
      }
    }, [state?.eligibility.isVerifiedForSbp, params.returnTo, router, stopPoll, onVerified])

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
      }) ?? null

    const showInline = ui === "full" && !renderTrigger

    return (
      <>
        {showInline ? (
          <View style={styles.root}>
            <Text style={styles.lead}>
              {t("verification.kycBridge.lead", {
                defaultValue: "Sending money by SBP needs a one-time identity check. It takes a few minutes and you only do it once.",
              })}
            </Text>

            {state?.eligibility.status === "not_verified" ? (
              <View style={styles.rejected}>
                <Text style={styles.readyTitle}>{t("verification.kycBridge.rejected", { defaultValue: "We couldn't confirm your identity. Check the details below and start again." })}</Text>
                {(state.eligibility.reasons?.length ? state.eligibility.reasons : ["other"]).map((r) => (
                  <Text key={r} style={styles.readyText}>
                    {t(`verification.kycBridge.${{ passport: "reasonPassport", phone: "reasonPhone", passport_used: "reasonPassportUsed", tax_id: "reasonTaxId" }[r] ?? "reasonOther"}`, { defaultValue: "The check wasn't accepted. Please start again." })}
                  </Text>
                ))}
              </View>
            ) : null}

            <View style={styles.ready}>
              <Text style={styles.readyTitle}>{t("verification.kycBridge.readyTitle", { defaultValue: "Have ready" })}</Text>
              {(["ready1", "ready2", "ready3"] as const).map((k) => (
                <View key={k} style={styles.readyRow}>
                  <Icon name="check" size={16} color={colors.success} strokeWidth={2.6} />
                  <Text style={styles.readyText}>{t(`verification.kycBridge.${k}`)}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.privacy}>{t("verification.kycBridge.privacy", { defaultValue: "The check runs on our verification partner's secure page. Ciuna does not collect your passport data in the app." })}</Text>

            <PrimaryButton label={primaryLabel} onPress={() => void startVerification({ gesture: true }).catch(() => {})} busy={starting} />

            <PrimaryButton
              label={t("verification.bitbanker.refreshStatus", { defaultValue: "Refresh status" })}
              variant="ghost"
              onPress={() => void refresh({ poll: true })}
              disabled={loading}
            />

            {state?.session?.expiresAt ? (
              <Text style={styles.meta}>
                {t("verification.kycBridge.linkExpires", {
                  defaultValue: "This link works until {{time}}. You can start again any time.",
                  time: new Date(state.session.expiresAt).toLocaleTimeString(),
                })}
              </Text>
            ) : null}

            {state?.eligibility.status === "checking" ? (
              <Text style={styles.meta}>
                {t("verification.kycBridge.reviewPending", {
                  defaultValue: "We're checking your details. This usually takes a few minutes. You can leave this screen: Send unlocks as soon as it's confirmed.",
                })}
              </Text>
            ) : null}
          </View>
        ) : (
          trigger
        )}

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

const styles = StyleSheet.create({
  root: { gap: 16 },
  lead: { fontSize: typeSize.body, lineHeight: 22, color: colors.text },
  ready: { gap: 8, padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  readyTitle: { fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  readyRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  readyText: { flex: 1, fontSize: typeSize.meta, lineHeight: 20, color: colors.text },
  rejected: { gap: 8, padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger ?? colors.border },
  privacy: { fontSize: typeSize.meta, lineHeight: 20, color: colors.muted },
  meta: { fontSize: typeSize.meta, lineHeight: 20, color: colors.muted },
})
