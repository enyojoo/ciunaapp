import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { AppText } from "@/components/ui/app-text"
import { QUOTE_FEES_UNAVAILABLE, type SendQuotePreviewNotice } from "@/lib/bitbanker-quote-notice"
import { onestFor } from "@/lib/fonts"
import { space } from "@/lib/theme"

const DEFAULT_COPY: Record<string, string> = {
  "send.mobile.quoteBelowMinRub": "Send at least 1,000 RUB.",
  "send.mobile.quoteMinContribution": "Send a higher amount to continue.",
  "send.quoteDeskRateNotConfigured": "This corridor isn't ready for RUB sends yet.",
  "send.quoteMinContribution": "Send a higher amount to continue.",
  "send.mobile.verifyRequired": "Complete verification to send.",
}

const useNoticeText = () => {
  const { t } = useTranslation("app")
  const late = (notice: SendQuotePreviewNotice) =>
    notice.cause === "offline"
      ? t("send.feeOffline", { defaultValue: "No connection. We'll keep trying." })
      : notice.cause === "down"
        ? t("send.feeDown", { defaultValue: "Can't get the fee right now. Still trying." })
        : t("send.feeStill", { defaultValue: "Still confirming the fee." })
  return (notice: SendQuotePreviewNotice) => isFeeLate(notice) ? late(notice) : t(notice.messageKey, { defaultValue: DEFAULT_COPY[notice.messageKey] ?? "Something went wrong. Try again.", ...(notice.messageParams ?? {}) })
}

/** A small line about the fee or the rate. */
export function SendQuoteNotice({ notice }: { notice: SendQuotePreviewNotice }) {
  const text = useNoticeText()
  return (
    <View accessibilityRole="alert">
      <AppText variant="caption" tone={notice.kind === "warning" ? "danger" : "muted"} style={smallNote}>
        {text(notice)}
      </AppText>
    </View>
  )
}

/** The fee is only late: the rows keep their loading bars and the app keeps asking. */
export const isFeeLate = (notice?: SendQuotePreviewNotice | null) => notice?.messageKey === QUOTE_FEES_UNAVAILABLE

/**
 * The fee and the total. While the fee is late the rows keep their loading bars, with one small line under them. When
 * the amount has to change first, one message stands in place of the rows. The space is the same in every case, so
 * nothing on the screen moves.
 */
export function SendFeeBlock({ blocked, notice, inset = 0, children }: { blocked: boolean; notice?: SendQuotePreviewNotice | null; inset?: number; children: ReactNode }) {
  const { t } = useTranslation("app")
  const text = useNoticeText()
  return (
    <View>
      <View style={blocked && styles.away} aria-hidden={blocked} accessibilityElementsHidden={blocked} importantForAccessibility={blocked ? "no-hide-descendants" : "auto"}>
        {children}
      </View>
      <View style={[styles.slot, { marginHorizontal: inset }]}>{!blocked && notice ? <SendQuoteNotice notice={notice} /> : null}</View>
      {blocked ? (
        <View style={[styles.instead, { paddingHorizontal: inset }]} accessibilityRole={notice ? "alert" : undefined}>
          <AppText variant="meta" tone={notice?.kind === "warning" ? "danger" : "muted"}>
            {notice ? text(notice) : t("send.feeNeedsAmount", { defaultValue: "Enter an amount within the limits to see the fee." })}
          </AppText>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  away: { opacity: 0 },
  slot: { minHeight: 16, marginBottom: space.sm },
  instead: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, justifyContent: "center" },
})

/** The smallest text size, in regular weight: the limits line and the fee line. */
export const smallNote = { fontFamily: onestFor("500"), letterSpacing: 0 } as const
