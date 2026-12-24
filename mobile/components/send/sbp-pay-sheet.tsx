import { createElement, useCallback, useEffect, useRef, useState } from "react"
import { AppState, Linking, Platform, StyleSheet, View } from "react-native"
import { WebView, type WebViewNavigation } from "react-native-webview"
import QRCode from "react-native-qrcode-svg"
import * as Clipboard from "expo-clipboard"
import { useTranslation } from "react-i18next"
import { AppText } from "@/components/ui/app-text"
import { Button } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { fetchWithAuth } from "@/lib/api"
import { formatCountdown } from "@/lib/countdown"
import { formatMoney } from "@/lib/money"
import { useCountdown } from "@/lib/use-countdown"
import { useWebCenteredModal } from "@/lib/web-centered-modal"
import { colors, radius, space } from "@/lib/theme"

export type SbpPayment = { qrData: string | null; link: string | null; amount: number | null }

/** A bank app link (not the SBP page itself). Opening it leaves the sheet on screen. */
function openBankApp(url: string) {
  if (/^https?:/i.test(url)) return false
  void Linking.openURL(url).catch(() => {})
  return true
}

type StatusBody = {
  status?: string
  payment?: Partial<SbpPayment> & { payed?: boolean }
  expiresAt?: string | null
  rateLockedUntil?: string | null
}

/** Anything past `pending` means the money arrived (the webhook, or this poll, moved the transfer on). */
const WAITING = "pending"

/**
 * Phone (the app and mobile web) shows the SBP page inside this sheet. The customer picks a bank there; that choice opens
 * their bank app, and this sheet stays up with the payment status. A wide web screen shows the same link as a QR code.
 * Closing never cancels the request. A completed payment closes the sheet into the order by itself.
 */
export function SbpPaySheet({
  open,
  transactionId,
  totalRub,
  initial,
  onClose,
}: {
  open: boolean
  transactionId: string
  totalRub: number
  initial?: SbpPayment | null
  onClose: () => void
}) {
  const { t } = useTranslation("app")
  /** Wide web keeps the customer on this screen with a QR. The app and phone web open the SBP page. */
  const desk = useWebCenteredModal()
  const [payment, setPayment] = useState<SbpPayment | null>(initial ?? null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [lockedUntil, setLockedUntil] = useState<string | null>(null)
  const [ended, setEnded] = useState<"expired" | "closed" | null>(null)
  const [received, setReceived] = useState(false)
  const [copied, setCopied] = useState(false)
  const stopPoll = useRef(false)
  const close = useRef(onClose)
  close.current = onClose

  const poll = useCallback(async () => {
    if (stopPoll.current) return
    try {
      const res = await fetchWithAuth(`/api/send/transfers/${encodeURIComponent(transactionId)}/payment-status`)
      if (res.status === 404) {
        stopPoll.current = true
        return
      }
      if (!res.ok) return
      const body = (await res.json()) as StatusBody
      if (body.payment) setPayment({ qrData: body.payment.qrData ?? null, link: body.payment.link ?? null, amount: body.payment.amount ?? null })
      if (body.expiresAt) setExpiresAt(body.expiresAt)
      if (body.rateLockedUntil) setLockedUntil(body.rateLockedUntil)
      const status = String(body.status || WAITING)
      const lapsed = Boolean(body.expiresAt && new Date(body.expiresAt).getTime() <= Date.now())
      // The transfer itself has to leave "pending". An invoice flag alone used to close this sheet while the order stayed unpaid.
      const moved = ["processing", "completed", "deposited", "converting", "converted"].includes(status)
      if (moved && body.payment?.payed !== false) {
        setReceived(true)
      } else if (lapsed || status === "expired") {
        setEnded("expired")
      } else if (status === "cancelled" || status === "failed") {
        setEnded(lapsed ? "expired" : "closed")
      }
    } catch {
      // a dropped request is retried on the next tick
    }
  }, [transactionId])

  useEffect(() => {
    if (!open) {
      stopPoll.current = false
      return
    }
    setReceived(false)
    setEnded(null)
    void poll()
    const id = setInterval(() => void poll(), 3000)
    // Coming back from the bank app: check at once instead of waiting for the next tick.
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void poll()
    })
    return () => {
      clearInterval(id)
      sub.remove()
    }
  }, [open, poll])

  // Once the transfer has moved on, say so for a moment, then close into the order.
  useEffect(() => {
    if (!open || !received) return
    stopPoll.current = true
    const id = setTimeout(() => close.current(), 1500)
    return () => clearTimeout(id)
  }, [open, received])

  const left = useCountdown(expiresAt)
  const lockLeft = useCountdown(lockedUntil)
  const expired = ended === "expired" || (left != null && left <= 0)
  const awaiting = !expired && ended !== "closed" && !received
  /** Phones give the sheet to the bank page: full height from the start, so it does not jump when the link arrives. */
  const bankView = !desk && awaiting
  const amount = payment?.amount ?? totalRub
  const urgent = left != null && left < 5 * 60_000

  const copyLink = async () => {
    if (!payment?.link) return
    await Clipboard.setStringAsync(payment.link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size={bankView ? "tall" : "auto"}
      fill={bankView}
      title={t("send.sbp.title", { defaultValue: "Pay by SBP" })}
      footer={
        <View style={styles.footer}>
          {awaiting ? (
            <AppText variant="meta" style={[styles.hint, urgent && styles.hintUrgent]}>
              {t("send.sbp.unpaidNote", { defaultValue: "Note: several unpaid requests in a row pause SBP for you." })}
            </AppText>
          ) : null}
          <Button variant="ghost" label={awaiting ? t("send.sbp.later", { defaultValue: "I'll pay later" }) : t("a11y.close", { defaultValue: "Close" })} onPress={onClose} />
        </View>
      }
    >
      <View style={[styles.body, bankView && styles.fill]}>
        <View style={bankView ? styles.summary : styles.amountBlock}>
          <View style={bankView ? undefined : styles.amountBlock}>
            <AppText variant="meta" tone="muted">
              {t("transferDetail.sbp.exact", { defaultValue: "Pay exactly" })}
            </AppText>
            <AppText variant={bankView ? "headline" : "largeTitle"} style={styles.amount}>
              {formatMoney(amount, "RUB")}
            </AppText>
          </View>
          {awaiting ? (
            <View style={styles.status} accessibilityLiveRegion="polite">
              <View style={styles.pulse} />
              <AppText variant="meta" style={styles.statusText}>
                {t("send.sbp.waiting", { defaultValue: "Waiting for your payment" })}
                {left != null ? `  ·  ${formatCountdown(left)}` : ""}
              </AppText>
            </View>
          ) : null}
        </View>

        {received ? (
          <View style={styles.received} accessibilityRole="alert">
            <AppText variant="meta" style={styles.receivedText}>
              {t("send.sbp.received", { defaultValue: "Payment received. Opening your transfer." })}
            </AppText>
          </View>
        ) : expired || ended === "closed" ? (
          <View style={styles.notice} accessibilityRole="alert">
            <AppText variant="meta" style={styles.noticeText}>
              {ended === "closed"
                ? t("send.sbp.closed", { defaultValue: "This payment request was cancelled." })
                : t("send.sbp.expired", { defaultValue: "This payment request has expired. Start a new send to pay." })}
            </AppText>
          </View>
        ) : (
          <>
            {lockLeft != null && lockLeft > 0 ? (
              <AppText variant="meta" tone="muted" style={styles.center}>
                {t("transferDetail.sbp.locked", { time: formatCountdown(lockLeft), defaultValue: "Rate locked for {{time}}" })}
              </AppText>
            ) : null}

            {bankView ? (
              payment?.link ? (
                <SbpBankPage url={payment.link} />
              ) : (
                <Skeleton rounded={radius.card} style={styles.fill} />
              )
            ) : payment?.link ? (
              <View style={styles.qrWrap}>
                <View style={styles.qrPlate} accessibilityLabel={t("send.qrCodeAlt", { defaultValue: "Payment QR code" })}>
                  <QRCode value={payment.link} size={180} color={colors.text} backgroundColor={colors.surface} />
                </View>
                <AppText variant="meta" tone="muted" style={styles.center}>
                  {t("transferDetail.sbp.scan", { defaultValue: "Scan the QR code in your banking app and pay exactly this amount." })}
                </AppText>
                <Button variant="tinted" size="sm" fullWidth={false} label={copied ? t("send.sbp.copied", { defaultValue: "Link copied" }) : t("send.sbp.copyLink", { defaultValue: "Copy payment link" })} onPress={() => void copyLink()} />
              </View>
            ) : null}
          </>
        )}
      </View>
    </Sheet>
  )
}

/** The SBP page, inside the sheet. A bank-app link opens the phone app and leaves this page where it is. */
function SbpBankPage({ url }: { url: string }) {
  if (Platform.OS === "web") {
    return (
      <View style={styles.bankFrame}>
        {createElement("iframe", {
          src: url,
          title: "SBP",
          style: { width: "100%", height: "100%", border: "none", backgroundColor: colors.surface },
        })}
      </View>
    )
  }
  return (
    <WebView
      source={{ uri: url }}
      style={styles.bankFrame}
      originWhitelist={["*"]}
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={(req: WebViewNavigation) => !openBankApp(req.url)}
    />
  )
}

const styles = StyleSheet.create({
  body: { gap: space.lg, paddingBottom: space.sm },
  fill: { flex: 1, minHeight: 0, height: undefined, gap: space.sm, paddingBottom: 0 },
  summary: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  footer: { gap: space.xs },
  hint: { color: colors.muted, textAlign: "center" },
  hintUrgent: { color: colors.warningText },
  bankFrame: { flex: 1, minHeight: 320, borderRadius: radius.card, overflow: "hidden", backgroundColor: colors.surface },
  amountBlock: { alignItems: "center", gap: 4 },
  amount: { fontVariant: ["tabular-nums"] },
  center: { textAlign: "center" },
  qrWrap: { alignItems: "center", gap: space.sm },
  qrPlate: { padding: space.md, borderRadius: radius.card, backgroundColor: colors.surface },
  status: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  pulse: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  statusText: { color: colors.text, fontVariant: ["tabular-nums"] },
  notice: { padding: space.md, borderRadius: radius.row, backgroundColor: colors.dangerSurface },
  noticeText: { color: colors.dangerText, textAlign: "center" },
  received: { padding: space.md, borderRadius: radius.row, backgroundColor: colors.successSurface },
  receivedText: { color: colors.successText, textAlign: "center" },
})
