import { StyleSheet, Text, View } from "react-native"
import { CheckCircle2, Clock, CreditCard, MapPin, Package, Truck, XCircle } from "@/components/ui/line-icons"
import { useTranslation } from "react-i18next"
import { deliveryRequestStage, deliveryStage, pickupStage, type DeliveryArrangement } from "@ciuna/shared"
import { DetailHero } from "@/components/detail-kit"
import { colors, radius, type as typeSize } from "@/lib/theme"

type OrderLike = {
  fulfillment_state: string
  payment_state: string
  fulfillment_mode: string
  events?: { kind: string; created_at: string }[]
  pickup_slot_end?: string | null
  delivery?: DeliveryArrangement | null
  snapshot: { deliveryAddressLine?: string; pickupLocation?: string; pickupHours?: string }
}

const TONE: Record<string, { bg: string; fg: string; Icon: typeof Package }> = {
  awaiting_payment: { bg: colors.warningSurface, fg: colors.warningText, Icon: CreditCard },
  awaiting_acceptance: { bg: colors.warningSurface, fg: colors.warningText, Icon: Clock },
  accepted: { bg: colors.successSurface, fg: colors.success, Icon: CheckCircle2 },
  in_progress: { bg: colors.warningSurface, fg: colors.warningText, Icon: Package },
  fulfilled: { bg: colors.successSurface, fg: colors.success, Icon: CheckCircle2 },
  cancelled: { bg: colors.neutralSurface, fg: colors.neutralText, Icon: XCircle },
  expired: { bg: colors.neutralSurface, fg: colors.neutralText, Icon: Clock },
  // Pickup and delivery-request steps are labels on existing colours (success, warning), not new ones.
  ready_pickup: { bg: colors.successSurface, fg: colors.success, Icon: CheckCircle2 },
  collected: { bg: colors.successSurface, fg: colors.success, Icon: CheckCircle2 },
  not_collected: { bg: colors.warningSurface, fg: colors.warningText, Icon: Clock },
  dr_waiting: { bg: colors.warningSurface, fg: colors.warningText, Icon: Clock },
  dr_arranged: { bg: colors.successSurface, fg: colors.success, Icon: Truck },
  out_for_delivery: { bg: colors.successSurface, fg: colors.success, Icon: Truck },
}

/** One icon, one status badge and a plain sentence: where this order is right now. */
export function OrderStatusHeader({ order, reason, onChat }: { order: OrderLike; /** Why it was cancelled, when known. */ reason?: string; /** The hero's one action: open the chat with the seller. */ onChat?: () => void }) {
  const { t } = useTranslation("app")
  // An unpaid order whose payment window closed stays `awaiting_payment` on fulfilment; show it as expired so the
  // header and the payment line below never disagree.
  const paymentExpired = order.payment_state === "expired" && order.fulfillment_state === "awaiting_payment"
  const pickup = pickupStage(order)
  const request = deliveryRequestStage(order)
  const own = deliveryStage(order)
  const special =
    pickup === "ready" ? "ready_pickup"
    : pickup === "collected" ? "collected"
    : pickup === "not_collected" ? "not_collected"
    : request === "waiting" ? "dr_waiting"
    : request === "arranged" ? "dr_arranged"
    : own === "out" ? "out_for_delivery"
    : null
  const state = paymentExpired ? "expired" : special || (order.fulfillment_state in TONE ? order.fulfillment_state : "awaiting_payment")
  return (
    <DetailHero
      eyebrow={t(`marketplace.${state}`, { defaultValue: state })}
      title={t(`marketplace.statusLine.${state}`, { defaultValue: "" })}
      sub={reason}
      action={onChat ? { label: t("chat.messageSeller", { defaultValue: "Message seller" }), onPress: onChat } : undefined}
    />
  )
}

/** Where it goes (delivery address) or where to collect it (pickup place and hours). */
export function OrderPlaceCard({ order }: { order: OrderLike }) {
  const { t } = useTranslation("app")
  const snap = order.snapshot
  const rows: { key: string; label: string; value: string; Icon: typeof MapPin }[] = []
  if (order.fulfillment_mode === "delivery" && snap.deliveryAddressLine) {
    rows.push({ key: "addr", label: t("marketplace.address", { defaultValue: "Delivery address" }), value: snap.deliveryAddressLine, Icon: MapPin })
  }
  if (order.fulfillment_mode === "pickup") {
    if (snap.pickupLocation) {
      rows.push({ key: "loc", label: t("marketplace.pickupLocation", { defaultValue: "Pickup location" }), value: snap.pickupLocation, Icon: MapPin })
    }
    if (snap.pickupHours) {
      rows.push({ key: "hrs", label: t("marketplace.pickupHours", { defaultValue: "Pickup hours" }), value: snap.pickupHours, Icon: Clock })
    }
  }
  if (!rows.length) return null
  return (
    <View style={styles.place}>
      {rows.map(({ key, label, value, Icon }) => (
        <View key={key} style={styles.row}>
          <View style={styles.rowIcon}>
            <Icon size={16} color={colors.primaryText} strokeWidth={2.2} />
          </View>
          <View style={styles.rowBody}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={styles.rowValue}>{value}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  body: { flex: 1, minWidth: 0, gap: 6, alignItems: "flex-start" },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: typeSize.caption, fontWeight: "600" },
  line: { fontSize: typeSize.body, lineHeight: 22, color: colors.text },
  reason: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  place: { gap: 14, padding: 14, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  rowIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primaryTint, alignItems: "center", justifyContent: "center" },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { fontSize: typeSize.caption, fontWeight: "600", color: colors.muted },
  rowValue: { fontSize: typeSize.label, lineHeight: 21, color: colors.text },
})
