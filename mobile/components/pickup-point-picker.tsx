import { Linking, Pressable, StyleSheet, Text, View } from "react-native"
import { MapPin } from "@/components/ui/line-icons"
import { Icon } from "@/components/ui/icon"
import { useTranslation } from "react-i18next"
import { mapsUrl, type PickupPointInfo } from "@ciuna/shared"
import { OptionRow } from "@/components/fulfilment-picker"
import { colors, radius, type as typeSize } from "@/lib/theme"

/** Plain link to the address in Maps. No map, no pin, no SDK: a search link built from the address text. */
export function MapsLink({ address }: { address: string }) {
  const { t } = useTranslation("app")
  const label = t("marketplace.pickupPoint.openMaps", { defaultValue: "Open in Maps" })
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={() => void Linking.openURL(mapsUrl(address))} style={styles.maps} hitSlop={4}>
      <Text style={styles.mapsText}>{label}</Text>
      <Icon name="external" size={16} color={colors.primaryText} strokeWidth={2.2} />
    </Pressable>
  )
}

function Hours({ text }: { text?: string }) {
  if (!text) return null
  return (
    <View style={styles.hours}>
      <Icon name="clock" size={14} color={colors.muted} strokeWidth={2} />
      <Text style={styles.hoursText}>{text}</Text>
    </View>
  )
}

/**
 * Where to collect. A list of radio rows when the store has more than one point; one point is a fact card, not a choice.
 * A point without weekly hours (legacy) shows its hours as text and says there is no time step.
 */
export function PickupPointPicker({
  points,
  selectedId,
  onSelect,
  unavailable,
}: {
  points: PickupPointInfo[]
  selectedId?: string
  onSelect: (id: string) => void
  /** The chosen point was switched off while the buyer was checking out. */
  unavailable?: boolean
}) {
  const { t } = useTranslation("app")
  const chosen = points.find((p) => p.id === selectedId)
  const legacy = chosen ? !chosen.slotsRequired : points.length === 1 && !points[0].slotsRequired
  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>{t("marketplace.pickupPoint.title", { defaultValue: "Pickup point" })}</Text>
      {unavailable ? (
        <View style={styles.banner} accessibilityRole="alert">
          <Text style={styles.bannerTitle}>{t("marketplace.pickupPoint.unavailableTitle", { defaultValue: "This pickup point is not available" })}</Text>
          <Text style={styles.bannerBody}>{t("marketplace.pickupPoint.unavailableBody", { defaultValue: "Choose another pickup point, or another way to get your order." })}</Text>
        </View>
      ) : null}
      {points.length > 1 ? (
        <View style={styles.list} accessibilityRole="radiogroup">
          {points.map((p) => {
            const on = p.id === selectedId
            return (
              <OptionRow key={p.id} selected={on} title={p.name} onPress={() => onSelect(p.id)} accessibilityLabel={`${p.name}, ${p.address}`}>
                <Text style={styles.address}>{p.address}</Text>
                <Hours text={p.hoursText} />
                {p.note ? <Text style={styles.note}>{p.note}</Text> : null}
                {on ? <MapsLink address={p.address} /> : null}
              </OptionRow>
            )
          })}
        </View>
      ) : points[0] ? (
        <View style={styles.fact}>
          <MapPin size={20} color={colors.muted} strokeWidth={2} style={styles.factIcon} />
          <View style={styles.factBody}>
            <Text style={styles.name}>{points[0].name}</Text>
            <Text style={styles.address}>{points[0].address}</Text>
            <Hours text={points[0].hoursText} />
            {points[0].note ? <Text style={styles.note}>{points[0].note}</Text> : null}
            <MapsLink address={points[0].address} />
          </View>
        </View>
      ) : null}
      {legacy ? <Text style={styles.legacy}>{t("marketplace.pickupPoint.legacyNote", { defaultValue: "This store has no pickup times. Collect during opening hours, or message the seller first." })}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  heading: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
  list: { gap: 8 },
  fact: { flexDirection: "row", gap: 12, padding: 14, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  factIcon: { marginTop: 2 },
  factBody: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  address: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  hours: { flexDirection: "row", alignItems: "center", gap: 6 },
  hoursText: { flex: 1, fontSize: typeSize.meta, lineHeight: 18, color: colors.text },
  note: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  maps: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" },
  mapsText: { fontSize: typeSize.label, fontWeight: "600", color: colors.primaryText, textDecorationLine: "underline" },
  legacy: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  banner: { gap: 4, padding: 14, borderRadius: radius.row, backgroundColor: colors.dangerSurface },
  bannerTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.danger },
  bannerBody: { fontSize: typeSize.meta, lineHeight: 18, color: colors.text },
})
