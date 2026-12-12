import { Image, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { designColors } from "@ciuna/shared/design"
import { Avatar } from "@/components/avatar"
import { DesignIcon } from "@/components/ui/icon"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { formatMoney } from "@/lib/money"
import { maskAccount } from "@/lib/mask-account"
import { onestFor } from "@/lib/fonts"
import type { Quote } from "@/lib/fx"
import type { RecipientRow } from "@/lib/types"
import { colors, radius } from "@/lib/theme"

/**
 * Review and pay from the design: one ink hero with the total and what the person gets, the payment method for the pay
 * currency (SBP in Russia), then who gets it. It is the last step.
 */
export function SendReviewDesign({
  sendCurrency,
  receiveCurrency,
  quote,
  recipient,
  usesBitbanker,
  qrData,
  onChangeRecipient,
}: {
  sendCurrency: string
  receiveCurrency: string
  quote: Quote
  recipient: RecipientRow | undefined
  usesBitbanker: boolean
  qrData?: string | null
  onChangeRecipient: () => void
}) {
  const { t } = useTranslation("app")
  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>{t("send.youPay", { defaultValue: "You pay" }).toUpperCase()}</Text>
        <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(quote.totalAmount, sendCurrency)}
        </Text>
        {recipient ? (
          <View style={styles.getsRow}>
            <Text style={styles.gets}>{t("send.recipientGets", { name: recipient.full_name, defaultValue: "{{name}} gets" })}</Text>
            <Text style={styles.getsValue}>{formatMoney(quote.receiveAmount, receiveCurrency)}</Text>
          </View>
        ) : null}
      </View>

      <ListGroup title={t("send.payWith", { defaultValue: "Pay with" })}>
        <ListRow
          leading={<DesignIcon name={usesBitbanker ? "bolt" : "receipt"} size={22} color={colors.primaryText} />}
          title={usesBitbanker ? t("send.methodSbp", { defaultValue: "SBP" }) : t("send.methodBank", { defaultValue: "Bank transfer" })}
          subtitle={
            usesBitbanker
              ? t("send.methodSbpHint", { defaultValue: "Instant, from your bank app" })
              : t("send.methodBankHint", { defaultValue: "Upload a receipt after you pay" })
          }
          trailing={<DesignIcon name="check" size={20} color={colors.primaryText} />}
          chevron={false}
        />
      </ListGroup>

      {recipient ? (
        <ListGroup title={t("send.recipientLabel", { defaultValue: "Recipient" })}>
          <ListRow
            leading={<Avatar name={recipient.full_name} size={40} />}
            title={recipient.full_name}
            subtitle={[recipient.bank_name, maskAccount(recipient.account_number)].filter(Boolean).join(" · ")}
            value={t("send.change", { defaultValue: "Change" })}
            onPress={onChangeRecipient}
            chevron={false}
          />
        </ListGroup>
      ) : null}

      {qrData ? (
        <View style={styles.qrWrap}>
          <Image source={{ uri: qrData }} style={styles.qr} accessibilityLabel={t("send.qrCodeAlt")} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  hero: { backgroundColor: designColors.hero, borderRadius: radius.hero, padding: 20, gap: 4 },
  eyebrow: { fontSize: 12, fontWeight: "600", letterSpacing: 0.48, color: designColors.onHeroMuted, fontFamily: onestFor("600"), marginBottom: 4 },
  total: { fontSize: 44, lineHeight: 50, fontWeight: "700", letterSpacing: -0.5, color: designColors.onHero, fontFamily: onestFor("700"), fontVariant: ["tabular-nums"] },
  getsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12 },
  gets: { fontSize: 14, color: designColors.onHeroMuted, fontFamily: onestFor("400") },
  getsValue: { fontSize: 14, fontWeight: "700", color: designColors.heroAccent, fontFamily: onestFor("700") },
  qrWrap: { alignItems: "center", paddingVertical: 8 },
  qr: { width: 220, height: 220, borderRadius: radius.card },
})
