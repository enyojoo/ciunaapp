import type { ReactNode } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Icon } from "@/components/ui/icon"
import { formatExchangeRateDisplay } from "@ciuna/shared"
import { Skeleton } from "@/components/ui/skeleton"
import { SendFeeBlock, isFeeLate } from "@/components/send/send-quote-notice"
import type { SendQuotePreviewNotice } from "@/lib/bitbanker-quote-notice"
import { formatMoney } from "@/lib/money"
import type { SendFlowStep } from "@/components/send/send-step-progress"
import { colors, radius, shadows, type as typeSize } from "@/lib/theme"

const STEPS: { key: "amount" | "recipient" | "review" | "pay"; flow: SendFlowStep | null }[] = [
  { key: "amount", flow: "amount" },
  { key: "recipient", flow: "recipient" },
  { key: "review", flow: "pay" },
  { key: "pay", flow: null },
]

/** The four steps on wide screens: Amount, Recipient, Review, Pay. Pay is the screen that follows (the order). */
export function SendStepper({ step }: { step: SendFlowStep }) {
  const { t } = useTranslation("app")
  const current = STEPS.findIndex((s) => s.flow === step)
  return (
    <View style={styles.stepper} accessibilityRole="list">
      {STEPS.map((s, i) => {
        const done = i < current
        const on = i === current
        return (
          <View key={s.key} style={styles.stepItem} accessibilityRole="text" accessibilityLabel={`${i + 1}. ${t(`send.steps.${s.key}`)}`}>
            <View style={[styles.stepDot, done && styles.stepDone, on && styles.stepOn]}>
              {done ? <Icon name="check" size={14} color={colors.onPrimary} strokeWidth={3} /> : <Text style={[styles.stepNum, on && styles.stepNumOn]}>{i + 1}</Text>}
            </View>
            <Text style={[styles.stepLabel, (on || done) && styles.stepLabelOn]}>{t(`send.steps.${s.key}`, { defaultValue: s.key })}</Text>
            {i < STEPS.length - 1 ? <View style={[styles.stepLine, done && styles.stepLineDone]} /> : null}
          </View>
        )
      })}
    </View>
  )
}

/** Form on the left, the live quote on the right; the quote stays in place through every step. */
export function SendDesktopFrame({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.frame}>
      <View style={styles.main}>{children}</View>
      <View style={styles.aside}>{aside}</View>
    </View>
  )
}

export type AsideLimit = { currency: string; monthly_amount: number; used: number; remaining: number; resetsAt: string }

export function SendQuoteAside({
  sendAmount,
  sendCurrency,
  receiveCurrency,
  quote,
  processingFeeAmount,
  feePending,
  hidden,
  notice,
  limit,
  onSeeLimits,
  locale,
}: {
  sendAmount: string
  sendCurrency: string
  receiveCurrency: string
  quote: { rate: number; receiveAmount: number; totalAmount: number } | null
  processingFeeAmount: number
  feePending?: boolean
  /** True while the amount cannot be sent (a limit). The rows stay; the fee waits. */
  hidden?: boolean
  /** Why the fee could not be confirmed. */
  notice?: SendQuotePreviewNotice | null
  limit: AsideLimit | null
  onSeeLimits: () => void
  locale: string
}) {
  const { t } = useTranslation("app")
  const show = Boolean(quote) && !hidden
  const late = show && (notice ? isFeeLate(notice) : Boolean(feePending))
  const notYet = t("send.notYet", { defaultValue: "Not available yet" })
  const typed = Number(sendAmount) || 0
  const used = limit ? Math.min(100, Math.round((limit.used / limit.monthly_amount) * 100)) : 0
  return (
    <>
      <View style={styles.plate}>
        <Row label={t("send.aside.rate", { defaultValue: "Exchange rate" })} value={quote ? `1 ${sendCurrency} = ${formatExchangeRateDisplay(quote.rate)} ${receiveCurrency}` : notYet} />
        <Text style={styles.live}>{t("send.aside.live", { defaultValue: "Live rate" })}</Text>
        <View style={styles.rule} />
        <Row label={t("send.aside.sent", { defaultValue: "You send" })} value={formatMoney(typed, sendCurrency)} />
        <Row label={t("send.aside.gets", { defaultValue: "Recipient gets" })} value={quote ? formatMoney(quote.receiveAmount, receiveCurrency) : notYet} />
        <View style={styles.rule} />
        <SendFeeBlock blocked={!show || Boolean(notice && !late)} notice={show ? notice : null}>
          <View style={styles.row}>
            <Text style={styles.label}>{t("send.aside.fee", { defaultValue: "Processing fee" })}</Text>
            {late ? <Skeleton rounded={7} width={72} height={16} /> : <Text style={styles.value}>{processingFeeAmount > 0 ? formatMoney(processingFeeAmount, sendCurrency) : t("send.free", { defaultValue: "Free" })}</Text>}
          </View>
          <View style={[styles.row, styles.totalRow]}>
            <Text style={styles.totalLabel}>{t("send.aside.total", { defaultValue: "Total to pay" })}</Text>
            {late || !quote ? <Skeleton rounded={7} width={110} height={20} /> : <Text style={styles.totalValue}>{formatMoney(quote.totalAmount, sendCurrency)}</Text>}
          </View>
        </SendFeeBlock>
      </View>

      {limit ? (
        <View style={styles.plate}>
          <Text style={styles.plateTitle}>{t("send.aside.limitTitle", { defaultValue: "Your limit this month" })}</Text>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${used}%` }, limit.remaining <= 0 && styles.barFull]} />
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{t("send.aside.left", { defaultValue: "Left to send" })}</Text>
            <Text style={styles.value}>{formatMoney(limit.remaining, limit.currency)}</Text>
          </View>
          <Text style={styles.live}>{t("send.aside.resets", { date: new Date(limit.resetsAt).toLocaleDateString(locale, { dateStyle: "medium" }), defaultValue: "Resets {{date}}" })}</Text>
          <Pressable onPress={onSeeLimits} accessibilityRole="link" style={styles.linkHit}>
            <Text style={styles.link}>{t("send.seeLimits", { defaultValue: "See limits" })}</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  stepper: { flexDirection: "row", alignItems: "center", marginBottom: 24 },
  stepItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  stepDot: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.cardEdge, backgroundColor: colors.surface },
  stepDone: { backgroundColor: colors.success, borderColor: colors.success },
  stepOn: { borderColor: colors.primary },
  stepNum: { fontSize: typeSize.meta, fontWeight: "700", color: colors.muted },
  stepNumOn: { color: colors.primaryText },
  stepLabel: { fontSize: typeSize.meta, fontWeight: "600", color: colors.muted },
  stepLabelOn: { color: colors.text },
  stepLine: { flex: 1, height: 2, marginHorizontal: 8, backgroundColor: colors.cardEdge },
  stepLineDone: { backgroundColor: colors.success },
  // A readable column of steps with the summary right beside it, centred as a pair.
  frame: { flexDirection: "row", justifyContent: "center", alignItems: "flex-start", gap: 24 },
  main: { flex: 1, minWidth: 0, maxWidth: 520 },
  aside: { width: 380, gap: 16 },
  plate: { padding: 16, gap: 10, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadows.face },
  plateTitle: { fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  label: { fontSize: typeSize.body, color: colors.muted },
  value: { fontSize: typeSize.body, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] },
  live: { fontSize: typeSize.caption, color: colors.muted },
  rule: { height: 1, backgroundColor: colors.border },
  // One height for the figure and its placeholder.
  totalRow: { minHeight: 28, marginTop: 10, marginBottom: 6 },
  totalLabel: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
  totalValue: { fontSize: typeSize.headline, fontWeight: "800", color: colors.text, fontVariant: ["tabular-nums"] },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: colors.neutralSurface, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  barFull: { backgroundColor: colors.danger },
  linkHit: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { fontSize: typeSize.meta, fontWeight: "700", color: colors.primaryText, textDecorationLine: "underline" },
})

