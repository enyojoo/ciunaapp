import { useCallback, useEffect, useRef, useState } from "react"
import { AppState, Image, Linking, Platform, StyleSheet, View } from "react-native"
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
import { colors, radius, space } from "@/lib/theme"

export type SbpPayment = { qrData: string | null; link: string | null; amount: number | null }

type StatusBody = {
  status?: string
  payment?: Partial<SbpPayment> & { payed?: boolean }
  expiresAt?: string | null
  rateLockedUntil?: string | null
}

/** Anything past `pending` means the money arrived (the webhook, or this poll, moved the transfer on). */
const WAITING = "pending"

/**
 * "Pay by SBP" sheet that opens over Review the moment the QR exists. The button hands the payment link to the phone, which
 * lists the customer's banks; the QR is there for another device. It polls the transfer and, when the bank reports the payment,
 * calls `onPaid` so the caller can go to the order. Closing the sheet never cancels anything: the request stays open and can be
 * reopened from the order (the bank's QR cannot be cancelled, so a payment to it always completes).
 */
export function SbpPaySheet({
  open,
  transactionId,
  totalRub,
  initial,
  onPaid,
  onClose,
}: {
  open: boolean
  transactionId: string
  totalRub: number
  initial?: SbpPayment | null
  onPaid: () => void
  onClose: () => void
}) {
  const { t } = useTranslation("app")
  const [payment, setPayment] = useState<SbpPayment | null>(initial ?? null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [lockedUntil, setLockedUntil] = useState<string | null>(null)
  const [ended, setEnded] = useState<"expired" | "closed" | null>(null)
  const [copied, setCopied] = useState(false)
  const paidRef = useRef(false)

  const poll = useCallback(async () => {
    try {
      const res = await fetchWithAuth(`/api/send/transfers/${encodeURIComponent(transactionId)}/payment-status`)
      if (!res.ok) return
      const body = (await res.json()) as StatusBody
      if (body.payment) setPayment({ qrData: body.payment.qrData ?? null, link: body.payment.link ?? null, amount: body.payment.amount ?? null })
      if (body.expiresAt) setExpiresAt(body.expiresAt)
      if (body.rateLockedUntil) setLockedUntil(body.rateLockedUntil)
      const status = String(body.status || WAITING)
      if ((status !== WAITING && status !== "cancelled" && status !== "failed") || body.payment?.payed) {
        if (!paidRef.current) {
          paidRef.current = true
          onPaid()
        }
      } else if (status === "cancelled" || status === "failed") {
        setEnded("closed")
      }
    } catch {
      // a dropped request is retried on the next tick
    }
  }, [transactionId, onPaid])

  useEffect(() => {
    if (!open) return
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

  const left = useCountdown(expiresAt)
  const lockLeft = useCountdown(lockedUntil)
  const expired = ended === "expired" || (left != null && left <= 0)
  const amount = payment?.amount ?? totalRub
  const urgent = left != null && left < 5 * 60_000

  const openBank = () => {
    if (payment?.link) void Linking.openURL(payment.link)
  }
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
        <Button variant="ghost" size="lg" label={t("send.sbp.later", { defaultValue: "I'll pay later" })} onPress={onClose} />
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
            {payment?.link ? (
              <View style={styles.actions}>
                <Button size="lg" label={t("send.sbp.openBank", { defaultValue: "Open my bank app" })} onPress={openBank} />
                <AppText variant="meta" tone="muted" style={styles.center}>
                  {t("send.sbp.pickBank", { defaultValue: "Choose your bank on the next screen, then confirm the payment there." })}
                </AppText>
              </View>
            ) : (
              <Skeleton height={52} rounded={radius.row} />
            )}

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
            <View style={styles.qrWrap}>
              {payment?.qrData ? (
                <Image source={{ uri: payment.qrData }} style={styles.qr} accessibilityLabel={t("send.qrCodeAlt", { defaultValue: "Payment QR code" })} />
              ) : (
                <Skeleton width={160} height={160} rounded={radius.card} />
              )}
              <AppText variant="meta" tone="muted" style={styles.center}>
                {Platform.OS === "web"
                  ? t("transferDetail.sbp.scan", { defaultValue: "Scan the QR code in your banking app and pay exactly this amount." })
                  : t("send.sbp.orScan", { defaultValue: "Or scan this code from another device." })}
              </AppText>
              {payment?.link ? (
                <Button variant="tinted" size="sm" fullWidth={false} label={copied ? t("send.sbp.copied", { defaultValue: "Link copied" }) : t("send.sbp.copyLink", { defaultValue: "Copy payment link" })} onPress={() => void copyLink()} />
              ) : null}
            </View>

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
  actions: { gap: space.sm },
  center: { textAlign: "center" },
  qrWrap: { alignItems: "center", gap: space.sm },
  qr: { width: 160, height: 160, borderRadius: radius.card },
  status: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  pulse: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  statusText: { color: colors.text, fontVariant: ["tabular-nums"] },
  note: { padding: space.md, borderRadius: radius.row, backgroundColor: colors.fill },
  noteUrgent: { backgroundColor: colors.warningSurface },
  noteText: { color: colors.muted, textAlign: "center" },
  notice: { padding: space.md, borderRadius: radius.row, backgroundColor: colors.dangerSurface },
  noticeText: { color: colors.dangerText, textAlign: "center" },
})
