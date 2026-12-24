import { Linking, Pressable, StyleSheet, Text, View } from "react-native"
import { Icon } from "@/components/ui/icon"
import { useTranslation } from "react-i18next"
import { DELIVERY_WINDOW_HOURS, safeTrackingUrl, type DeliveryRequestStage, type MarketplaceOrder } from "@ciuna/shared"
import { formatMoney } from "@/lib/money"
import { colors, radius, type as typeSize } from "@/lib/theme"

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  )
}

/**
 * The buyer's delivery request and what the seller arranged. Waiting is amber; arranged shows carrier, time and cost
 * as the seller typed them, with a Track delivery link only when the seller added an https one. No map, no live courier.
 */
export function DeliveryRequestCard({ order, stage }: { order: MarketplaceOrder; stage: DeliveryRequestStage | null }) {
  const { t } = useTranslation("app")
  const snap = order.snapshot
  const d = order.delivery
  const track = safeTrackingUrl(d?.trackingUrl)
  const win = snap.deliveryWindow
  const ask = t("marketplace.deliveryCard.askSeller", { defaultValue: "Ask the seller" })
  const fee = d && d.feeAmount != null && d.feeCurrency ? t("marketplace.deliveryCard.costPaid", { fee: formatMoney(Number(d.feeAmount), d.feeCurrency), defaultValue: "{{fee}}, paid to the carrier" }) : ""
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t("marketplace.deliveryCard.title", { defaultValue: "Delivery request" })}</Text>
      {snap.deliveryAddressLine ? <Row label={t("marketplace.request.deliverTo", { defaultValue: "Deliver to" })} value={snap.deliveryAddressLine} /> : null}
      {win ? <Row label={t("marketplace.request.when", { defaultValue: "When" })} value={`${t(`marketplace.request.window.${win}`, { defaultValue: win })}, ${DELIVERY_WINDOW_HOURS[win]}`} /> : null}
      {snap.deliveryNote ? <Row label={t("marketplace.request.note", { defaultValue: "Note" })} value={snap.deliveryNote} /> : null}
      {snap.contactPhone ? <Row label={t("marketplace.contactPhone", { defaultValue: "Phone" })} value={snap.contactPhone} /> : null}

      {stage === "waiting" ? (
        <View style={styles.waiting} accessibilityRole="alert">
          <Text style={styles.waitingTitle}>{t("marketplace.deliveryCard.waitingTitle", { defaultValue: "Waiting for the seller to arrange delivery" })}</Text>
          <Text style={styles.waitingBody}>{t("marketplace.deliveryCard.waitingBody", { defaultValue: "They will book a carrier and add the details here." })}</Text>
        </View>
      ) : null}

      {d && (stage === "arranged" || stage === "delivered") ? (
        <View style={styles.arranged}>
          <Row label={t("marketplace.deliveryCard.carrier", { defaultValue: "Carrier" })} value={d.carrier} />
          <Row label={t("marketplace.deliveryCard.expected", { defaultValue: "Expected time" })} value={d.etaText || ask} />
          <Row label={t("marketplace.deliveryCard.cost", { defaultValue: "Cost" })} value={fee || ask} />
          {d.note ? <Row label={t("marketplace.deliveryCard.sellerNote", { defaultValue: "Note from the seller" })} value={d.note} /> : null}
          {track ? (
            <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(track)} style={styles.track} hitSlop={4}>
              <Text style={styles.trackText}>{t("marketplace.deliveryCard.track", { defaultValue: "Track delivery" })}</Text>
              <Icon name="external" size={16} color={colors.primaryText} strokeWidth={2.2} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.costLine}>{t("marketplace.deliveryCard.costLine", { defaultValue: "Cost is arranged with the seller and paid to the carrier. Ciuna charged the goods only." })}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  title: { fontSize: typeSize.label, fontWeight: "700", color: colors.text },
  row: { gap: 2 },
  label: { fontSize: typeSize.caption, fontWeight: "600", color: colors.muted },
  value: { fontSize: typeSize.body, lineHeight: 21, color: colors.text },
  waiting: { gap: 4, padding: 14, borderRadius: radius.row, backgroundColor: colors.warningSurface },
  waitingTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.warningText },
  waitingBody: { fontSize: typeSize.meta, lineHeight: 18, color: colors.warningText },
  arranged: { gap: 10, padding: 14, borderRadius: radius.row, backgroundColor: colors.paper },
  track: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" },
  trackText: { fontSize: typeSize.label, fontWeight: "600", color: colors.primaryText, textDecorationLine: "underline" },
  costLine: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
})
