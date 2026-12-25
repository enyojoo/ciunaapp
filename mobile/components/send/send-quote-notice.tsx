import { Pressable, StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { AppText } from "@/components/ui/app-text"
import type { SendQuotePreviewNotice } from "@/lib/bitbanker-quote-notice"
import { onestFor } from "@/lib/fonts"
import { space } from "@/lib/theme"

const FEE_UNAVAILABLE = "send.mobile.quoteFeesUnavailable"

const DEFAULT_COPY: Record<string, string> = {
  [FEE_UNAVAILABLE]: "Couldn't confirm the fee.",
  "send.mobile.quoteBelowMinRub": "Send at least 1,000 RUB.",
  "send.mobile.quoteMinContribution": "Send a higher amount to continue.",
  "send.quoteDeskRateNotConfigured": "This corridor isn't ready for RUB sends yet.",
  "send.quoteMinContribution": "Send a higher amount to continue.",
  "send.mobile.verifyRequired": "Complete verification to send.",
}

/** True when asking again can help; other notices need the person to change something first. */
const canRetry = (notice: SendQuotePreviewNotice | null | undefined, onRetry?: () => void) => Boolean(onRetry && notice?.messageKey === FEE_UNAVAILABLE)

/**
 * The small line at the foot of the breakdown for anything about the fee. Its space is always kept, so a message
 * coming or going never moves the screen. Trying again is in the fee row itself (`SendFeeUnknown`).
 */
export function SendQuoteNotice({ notice }: { notice: SendQuotePreviewNotice | null }) {
  const { t } = useTranslation("app")
  if (!notice) return <View style={styles.slot} />
  return (
    <View style={styles.slot} accessibilityRole="alert">
      <AppText variant="caption" tone={notice.kind === "warning" ? "danger" : "muted"} style={smallNote}>
        {t(notice.messageKey, { defaultValue: DEFAULT_COPY[notice.messageKey] ?? "Something went wrong. Try again.", ...(notice.messageParams ?? {}) })}
      </AppText>
    </View>
  )
}

/** Stands in the fee row when there is no confirmed fee: the way to get it, or that it is not there yet. Never a bare dash. */
export function SendFeeUnknown({ notice, onRetry }: { notice?: SendQuotePreviewNotice | null; onRetry?: () => void }) {
  const { t } = useTranslation("app")
  if (!canRetry(notice, onRetry)) {
    return (
      <AppText variant="meta" tone="muted">
        {t("send.notYet", { defaultValue: "Not available yet" })}
      </AppText>
    )
  }
  return (
    <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={14}>
      <AppText variant="label" tone="primary" style={styles.retry}>
        {t("send.retryFee", { defaultValue: "Try again" })}
      </AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  retry: { fontFamily: onestFor("600") },
  slot: { minHeight: 16, justifyContent: "center" },
  // Used by callers that sit the line under a list row.
  underRow: { paddingHorizontal: space.lg, paddingBottom: space.md, marginTop: -space.xs },
})

export const quoteNoticeUnderRow = styles.underRow

/** The smallest text size, in regular weight: the limits line and the fee line. */
export const smallNote = { fontFamily: onestFor("500"), letterSpacing: 0 } as const
