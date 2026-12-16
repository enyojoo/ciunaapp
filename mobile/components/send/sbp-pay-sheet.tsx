import { useCallback, useEffect, useRef, useState } from "react"
import { AppState, Linking, Platform, StyleSheet, View } from "react-native"
import QRCode from "react-native-qrcode-svg"
import * as Clipboard from "expo-clipboard"
import { useTranslation } from "react-i18next"
import { AppText } from "@/components/ui/app-text"
import { Button } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { fetchWithAuth } from "@/lib/api"
import { formatCountdown } from "@/lib/countdown"
import { formatMoney } from "@/lib/money"
import { useCountdown } from "@/lib/use-countdown"
import { useWebCenteredModal } from "@/lib/web-centered-modal"
import { colors, radius, space } from "@/lib/theme"

export type SbpPayment = { qrData: string | null; link: string | null; amount: number | null }

/** A tab opened in the Pay click, so a phone browser will still allow the bank link after the request returns. */
export type SbpHandoff = { location: { href: string }; closed: boolean; close: () => void }

export function armSbpHandoff(desk: boolean): SbpHandoff | null {
  if (desk || Platform.OS !== "web" || typeof window === "undefined") return null
  return window.open("about:blank", "_blank")
}

export function releaseSbpHandoff(popup: SbpHandoff | null) {
  if (!popup || popup.closed) return
  try {
    popup.close()
  } catch {
    // the customer may already have closed the tab
  }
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
 * Phone (the app and mobile web) opens the SBP page, where the customer picks a bank. A wide web screen keeps them here and
 * shows that same link as a QR code. The sheet still shows the amount, the wait, and the unpaid-request note. It polls the
 * transfer and, when the bank reports the payment, calls `onPaid`. Closing never cancels the request.
 */
export function SbpPaySheet({
  open,
  transactionId,
  totalRub,
  initial,
  handoff,
  onPaid,
  onClose,
}: {
  open: boolean
  transactionId: string
  totalRub: number
  initial?: SbpPayment | null
  /** Phone web: the tab opened by the Pay tap. Native ignores this and opens the bank link itself. */
  handoff?: SbpHandoff | null
  onPaid: () => void
  onClose: () => void
}) {
  const { t } = useTranslation("app")
  /** Wide web keeps the customer on this screen with a QR. The app and phone web open the SBP page. */
  const desk = useWebCenteredModal()
  const [payment, setPayment] = useState<SbpPayment | null>(initial ?? null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [lockedUntil, setLockedUntil] = useState<string | null>(null)
  const [ended, setEnded] = useState<"expired" | "closed" | null>(null)
  const [copied, setCopied] = useState(false)
  const paidRef = useRef(false)
  const handedOff = useRef(false)
  const stopPoll = useRef(false)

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
      const paid = Boolean(body.payment?.payed) || ["processing", "completed", "deposited", "converting", "converted"].includes(status)
      if (paid && status !== "cancelled" && status !== "failed" && status !== "expired") {
        if (!paidRef.current) {
          paidRef.current = true
          onPaid()
        }
      } else if (lapsed || status === "expired") {
        setEnded("expired")
      } else if (status === "cancelled" || status === "failed") {
        setEnded("closed")
      }
    } catch {
      // a dropped request is retried on the next tick
    }
  }, [transactionId, onPaid])

  useEffect(() => {
    if (!open) {
      handedOff.current = false
      stopPoll.current = false
      return
    }
    paidRef.current = false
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

  useEffect(() => {
    if (!open || desk || handedOff.current || !payment?.link) return
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) return
    handedOff.current = true
    if (handoff && !handoff.closed) {
      handoff.location.href = payment.link
      return
    }
    if (Platform.OS !== "web") void Linking.openURL(payment.link)
  }, [open, desk, handoff, payment?.link, expiresAt])

  const left = useCountdown(expiresAt)
  const lockLeft = useCountdown(lockedUntil)
  const expired = ended === "expired" || (left != null && left <= 0)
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
      title={t("send.sbp.title", { defaultValue: "Pay by SBP" })}
      footer={
        <Button
          variant="ghost"
          size="lg"
          label={expired || ended === "closed" ? t("a11y.close", { defaultValue: "Close" }) : t("send.sbp.later", { defaultValue: "I'll pay later" })}
          onPress={onClose}
        />
      }
    >
      <View style={styles.body}>
        <View style={styles.amountBlock}>
          <AppText variant="meta" tone="muted">
            {t("transferDetail.sbp.exact", { defaultValue: "Pay exactly" })}
          </AppText>
          <AppText variant="largeTitle" style={styles.amount}>
            {formatMoney(amount, "RUB")}
          </AppText>
        </View>

        {expired || ended === "closed" ? (
          <View style={styles.notice} accessibilityRole="alert">
            <AppText variant="meta" style={styles.noticeText}>
              {ended === "closed"
                ? t("send.sbp.closed", { defaultValue: "This payment request was cancelled." })
                : t("send.sbp.expired", { defaultValue: "This payment request has expired. Start a new send to pay." })}
            </AppText>
          </View>
        ) : (
          <>
            <View style={styles.status} accessibilityLiveRegion="polite">
              <View style={styles.pulse} />
              <AppText variant="meta" style={styles.statusText}>
                {t("send.sbp.waiting", { defaultValue: "Waiting for your payment" })}
                {left != null ? `  ·  ${formatCountdown(left)}` : ""}
              </AppText>
            </View>
            {lockLeft != null && lockLeft > 0 ? (
              <AppText variant="meta" tone="muted" style={styles.center}>
                {t("transferDetail.sbp.locked", { time: formatCountdown(lockLeft), defaultValue: "Rate locked for {{time}}" })}
              </AppText>
            ) : null}

            {desk && payment?.link ? (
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

            <View style={[styles.note, urgent && styles.noteUrgent]}>
              <AppText variant="meta" style={styles.noteText}>
                {t("send.sbp.unpaidNote", { defaultValue: "Pay this request: several unpaid requests in a row pause SBP for you." })}
              </AppText>
            </View>
          </>
        )}
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  body: { gap: space.lg, paddingBottom: space.sm },
  amountBlock: { alignItems: "center", gap: 4 },
  amount: { fontVariant: ["tabular-nums"] },
  center: { textAlign: "center" },
  qrWrap: { alignItems: "center", gap: space.sm },
  qrPlate: { padding: space.md, borderRadius: radius.card, backgroundColor: colors.surface },
  status: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  pulse: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  statusText: { color: colors.text, fontVariant: ["tabular-nums"] },
  note: { padding: space.md, borderRadius: radius.row, backgroundColor: colors.fill },
  noteUrgent: { backgroundColor: colors.warningSurface },
  noteText: { color: colors.muted, textAlign: "center" },
  notice: { padding: space.md, borderRadius: radius.row, backgroundColor: colors.dangerSurface },
  noticeText: { color: colors.dangerText, textAlign: "center" },
})
