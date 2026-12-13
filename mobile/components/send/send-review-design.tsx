import { Image, StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { designColors } from "@ciuna/shared/design"
import { SbpLogo } from "@/components/sbp-logo"
import { Amount } from "@/components/ui/amount"
import { AppText } from "@/components/ui/app-text"
import { HeroCard } from "@/components/ui/hero-card"
import { PaymentMethodRow } from "@/components/ui/payment-method-row"
import { DesignIcon } from "@/components/ui/icon"
import type { Quote } from "@/lib/fx"
import type { RecipientRow } from "@/lib/types"
import { shortName } from "@/lib/short-name"
import { colors, radius, space } from "@/lib/theme"

/**
 * MobileSend screen 4: ink hero + Pay with payment rails (`PaymentMethodRow`), matching design-system-v2 MobileSend.
 */
export function SendReviewDesign({
  sendCurrency,
  receiveCurrency,
  quote,
  recipient,
  usesBitbanker,
  qrData,
}: {
  sendCurrency: string
  receiveCurrency: string
  quote: Quote
  recipient: RecipientRow | undefined
  usesBitbanker: boolean
  qrData?: string | null
  /** @deprecated Recipient is chosen on the amount screen; kept for call-site compatibility. */
  onChangeRecipient?: () => void
}) {
  const { t } = useTranslation("app")
  const onHeroMuted = { color: designColors.onHeroMuted }

  return (
    <View style={styles.root}>
      <HeroCard eyebrow={t("send.youPay", { defaultValue: "You pay" })}>
        <Amount value={quote.totalAmount} currency={sendCurrency} size="hero" precise style={{ color: designColors.onHero }} />
        {recipient ? (
          <View style={styles.getsRow}>
            <AppText variant="meta" style={[styles.gets, onHeroMuted]} numberOfLines={2}>
              {t("send.recipientGets", { name: shortName(recipient.full_name), defaultValue: "{{name}} gets" })}
            </AppText>
            <Amount value={quote.receiveAmount} currency={receiveCurrency} size="body" precise style={styles.getsAmount} />
          </View>
        ) : null}
      </HeroCard>

      <View style={styles.payBlock}>
        <AppText variant="headline" accessibilityRole="header">
          {t("send.payWith", { defaultValue: "Pay with" })}
        </AppText>
        <View style={styles.payList}>
          {usesBitbanker ? (
            <PaymentMethodRow
              selected
              leadingFill
              title={t("send.methodSbp", { defaultValue: "SBP" })}
              subtitle={t("send.methodSbpHint", { defaultValue: "Instant, from your bank app" })}
              leading={<SbpLogo fill />}
            />
          ) : (
            <PaymentMethodRow
              selected
              title={t("send.methodBank", { defaultValue: "Bank transfer" })}
              leading={<DesignIcon name="receipt" size={22} color={colors.primaryText} />}
            />
          )}
        </View>
      </View>

      {qrData ? (
        <View style={styles.qrWrap}>
          <Image source={{ uri: qrData }} style={styles.qr} accessibilityLabel={t("send.qrCodeAlt")} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  getsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: space.md,
    marginTop: space.md,
  },
  gets: { flex: 1, minWidth: 0 },
  getsAmount: { flexShrink: 0, color: designColors.heroAccent },
  payBlock: { gap: 10, paddingHorizontal: space.xs },
  payList: { gap: 10 },
  qrWrap: { alignItems: "center", paddingVertical: space.sm },
  qr: { width: 220, height: 220, borderRadius: radius.card },
})