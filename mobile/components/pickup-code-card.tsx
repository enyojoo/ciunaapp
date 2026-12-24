import { StyleSheet, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { Icon } from "@/components/ui/icon"
import { useTranslation } from "react-i18next"
import { formatSlotTime, zonesDiffer, type MarketplaceOrder, type PickupStage } from "@ciuna/shared"
import { MapsLink } from "@/components/pickup-point-picker"
import { PrimaryButton } from "@/components/primary-button"
import { pickupSlotLine } from "@/lib/pickup-when"
import { colors, radius, type as typeSize } from "@/lib/theme"

/**
 * Where and when to collect an order, and the 4-digit code the seller asks for at hand-over. The code is the buyer's only;
 * it greys out once the order is collected. "Not collected" is an amber note, never red.
 */
export function PickupCodeCard({ order, stage }: { order: MarketplaceOrder; stage: PickupStage | null }) {
  const { t, i18n } = useTranslation("app")
  const router = useRouter()
  const locale = i18n.resolvedLanguage || i18n.language || "en"
  const snap = order.snapshot
  const zone = snap.pickupTimeZone || snap.timezone || ""
  const place = [snap.title?.split(" · ")[0], snap.pickupPointName].filter(Boolean).join(" · ")
  const address = snap.pickupLocation || ""
  const start = order.pickup_slot_start || snap.pickupSlotStart
  const end = order.pickup_slot_end || snap.pickupSlotEnd
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone
  const differs = !!start && !!zone && zonesDiffer(zone, device, new Date(start))
  const paid = ["paid", "refund_pending", "refunded"].includes(order.payment_state) && order.fulfillment_state !== "cancelled"
  const code = paid ? order.pickup_code || "" : ""
  const done = stage === "collected"
  const hint =
    done ? t("marketplace.pickupCard.noLongerNeeded", { defaultValue: "The code is no longer needed." })
    : stage === "preparing" || stage === null ? t("marketplace.pickupCard.hintPreparing", { defaultValue: "Keep it handy. You do not need it until the order is ready." })
    : t("marketplace.pickupCard.hintReady", { defaultValue: "They enter it to hand over your order." })
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t("marketplace.pickup", { defaultValue: "Pickup" })}</Text>
      {place ? <Text style={styles.place}>{place}</Text> : null}
      {address ? (
        <View style={styles.line}>
          <Icon name="pin" size={16} color={colors.muted} strokeWidth={2} />
          <Text style={styles.lineText}>{address}</Text>
        </View>
      ) : null}
      {start ? (
        <View style={styles.line}>
          <Icon name="clock" size={16} color={colors.muted} strokeWidth={2} />
          <View style={styles.lineBody}>
            <Text style={styles.lineText}>{pickupSlotLine(start, end, zone || device, locale, t)}</Text>
            {differs ? (
              <Text style={styles.meta}>
                {t("marketplace.slots.zoneConvert", {
                  theirs: formatSlotTime(start, zone),
                  mine: new Date(start).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
                  defaultValue: "{{theirs}} at the point is {{mine}} for you.",
                })}
              </Text>
            ) : null}
          </View>
        </View>
      ) : snap.pickupHours ? (
        <View style={styles.line}>
          <Icon name="clock" size={16} color={colors.muted} strokeWidth={2} />
          <Text style={styles.lineText}>{snap.pickupHours}</Text>
        </View>
      ) : null}
      {address ? <MapsLink address={address} /> : null}

      {stage === "ready" && order.collectUntil ? (
        <Text style={styles.until}>
          {t("marketplace.pickupCard.collectBy", { date: new Date(order.collectUntil).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" }), defaultValue: "Collect by {{date}}" })}
        </Text>
      ) : null}

      {code ? (
        <View style={styles.codeBlock}>
          <View style={styles.code} accessible accessibilityLabel={t("marketplace.pickupCard.codeAria", { code: code.split("").join(" "), defaultValue: "Pickup code {{code}}" })}>
            {code.split("").map((d, i) => (
              <View key={i} style={[styles.digitBox, done && styles.digitBoxDone]}>
                <Text style={[styles.digit, done && styles.digitDone]}>{d}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.caption}>
            {done ? t("marketplace.pickupCard.collectedCaption", { defaultValue: "Handed over with this code" }) : t("marketplace.pickupCard.showCode", { defaultValue: "Show this code to the seller" })}
          </Text>
          <Text style={styles.hint}>{hint}</Text>
        </View>
      ) : null}

      {stage === "not_collected" ? (
        <View style={styles.waiting}>
          <Text style={styles.waitingTitle}>{t("marketplace.pickupCard.waitingTitle", { defaultValue: "Still waiting for you" })}</Text>
          <Text style={styles.waitingBody}>{t("marketplace.pickupCard.waitingBody", { defaultValue: "The seller has not marked this order as collected. Message them to agree on a new time." })}</Text>
          <PrimaryButton label={t("chat.messageSeller", { defaultValue: "Message seller" })} onPress={() => router.push(`/orders/${order.id}/chat` as never)} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: 8, padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  title: { fontSize: typeSize.label, fontWeight: "700", color: colors.text },
  place: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  line: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  lineBody: { flex: 1, minWidth: 0, gap: 2 },
  lineText: { flex: 1, fontSize: typeSize.body, lineHeight: 21, color: colors.text },
  meta: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  until: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
  codeBlock: { alignItems: "center", gap: 6, paddingTop: 12, marginTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  code: { flexDirection: "row", gap: 10, justifyContent: "center", marginBottom: 6 },
  digitBox: { width: 60, height: 76, alignItems: "center", justifyContent: "center", borderRadius: 14, borderWidth: 1, borderColor: colors.inputEdge, backgroundColor: colors.paper },
  digitBoxDone: { backgroundColor: colors.neutralSurface, borderColor: colors.border },
  digit: { fontSize: 44, lineHeight: 52, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  digitDone: { color: colors.muted },
  caption: { fontSize: typeSize.body, fontWeight: "600", color: colors.text, textAlign: "center" },
  hint: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted, textAlign: "center" },
  waiting: { gap: 8, padding: 14, borderRadius: radius.row, backgroundColor: colors.warningSurface },
  waitingTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.warningText },
  waitingBody: { fontSize: typeSize.meta, lineHeight: 18, color: colors.warningText },
})
