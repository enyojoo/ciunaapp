import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { DELIVERY_WINDOWS, DELIVERY_WINDOW_HOURS, type DeliveryWindow } from "@ciuna/shared"
import { Field } from "@/components/field"
import { haptic } from "@/lib/haptics"
import { colors, radius, type as typeSize } from "@/lib/theme"

export const DELIVERY_NOTE_MAX = 200

/**
 * What a seller needs to arrange a carrier: address, a time window and a note. The phone is the checkout's contact phone
 * (asked once). No price anywhere: the cost is agreed afterwards and paid to the carrier.
 */
export function DeliveryRequestForm({
  address,
  onAddress,
  addressError,
  window: chosen,
  onWindow,
  note,
  onNote,
}: {
  address: string
  onAddress: (v: string) => void
  /** Shown under the field after Continue was pressed with the address empty. */
  addressError?: boolean
  window: DeliveryWindow
  onWindow: (w: DeliveryWindow) => void
  note: string
  onNote: (v: string) => void
}) {
  const { t } = useTranslation("app")
  const len = [...note].length
  const steps = ["step1", "step2", "step3"] as const
  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>{t("marketplace.delivery_request", { defaultValue: "Delivery request" })}</Text>
      <Field
        label={t("marketplace.address", { defaultValue: "Delivery address" })}
        accessibilityLabel={t("marketplace.address", { defaultValue: "Delivery address" })}
        value={address}
        onChangeText={onAddress}
        autoComplete="street-address"
        multiline
        error={addressError ? t("marketplace.request.addressError", { defaultValue: "Enter a street, house and apartment" }) : undefined}
      />
      <View style={styles.block}>
        <Text style={styles.label}>{t("marketplace.request.when", { defaultValue: "When" })}</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {DELIVERY_WINDOWS.map((w) => {
            const on = w === chosen
            return (
              <Pressable
                key={w}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  haptic.selection()
                  onWindow(w)
                }}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipLabel, on && styles.chipLabelOn]}>{t(`marketplace.request.window.${w}`, { defaultValue: w })}</Text>
                <Text style={[styles.chipHours, on && styles.chipLabelOn]}>{DELIVERY_WINDOW_HOURS[w]}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
      <Field
        label={`${t("marketplace.request.noteLabel", { defaultValue: "Note for the seller" })} · ${t("marketplace.optional", { defaultValue: "Optional" })}`}
        accessibilityLabel={t("marketplace.request.noteLabel", { defaultValue: "Note for the seller" })}
        value={note}
        onChangeText={(v) => onNote(v.slice(0, DELIVERY_NOTE_MAX))}
        maxLength={DELIVERY_NOTE_MAX}
        multiline
      />
      {len > 140 ? <Text style={styles.counter}>{`${len}/${DELIVERY_NOTE_MAX}`}</Text> : null}
      <View style={styles.cost}>
        <Text style={styles.costTitle}>{t("marketplace.request.costTitle", { defaultValue: "Cost is arranged with the seller" })}</Text>
        <Text style={styles.costBody}>{t("marketplace.request.costBody", { defaultValue: "Ciuna charges the price of the goods only. You pay the carrier directly." })}</Text>
      </View>
      <View style={styles.how}>
        <Text style={styles.label}>{t("marketplace.request.how", { defaultValue: "How it works" })}</Text>
        {steps.map((k, i) => (
          <View key={k} style={styles.step}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            <Text style={styles.stepText}>{t(`marketplace.request.${k}`, { defaultValue: k })}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  heading: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text, marginBottom: 8 },
  block: { marginBottom: 14, gap: 8 },
  label: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    width: "48.5%",
    minHeight: 56,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.inputEdge,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  chipLabel: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  chipLabelOn: { color: colors.onSelected },
  chipHours: { fontSize: typeSize.caption, color: colors.muted, fontVariant: ["tabular-nums"] },
  counter: { fontSize: typeSize.meta, color: colors.muted, textAlign: "right", marginTop: -8, marginBottom: 8 },
  cost: { gap: 4, padding: 14, borderRadius: radius.row, backgroundColor: colors.neutralSurface, marginBottom: 12 },
  costTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
  costBody: { fontSize: typeSize.meta, lineHeight: 18, color: colors.neutralText },
  how: { gap: 10 },
  step: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.neutralSurface },
  numText: { fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  stepText: { flex: 1, fontSize: typeSize.body, lineHeight: 22, color: colors.text },
})
