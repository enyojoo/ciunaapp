import type { ReactNode } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { MapPin, Store, Truck, Video } from "@/components/ui/line-icons"
import { useTranslation } from "react-i18next"
import type { FulfillmentMode } from "@ciuna/shared"
import { haptic } from "@/lib/haptics"
import { colors, radius, type as typeSize } from "@/lib/theme"

/** A radio row: the one shape for how-you-get-it options and for pickup points. Chosen = tint, orange edge and a filled radio. */
export function OptionRow({
  selected,
  onPress,
  title,
  hint,
  icon,
  children,
  accessibilityLabel,
}: {
  selected: boolean
  onPress: () => void
  title: string
  /** One muted line under the title: fee and time, or hours. */
  hint?: string
  icon?: ReactNode
  /** Detail under the title (address, hours, note). */
  children?: ReactNode
  accessibilityLabel?: string
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={accessibilityLabel || title}
      onPress={() => {
        haptic.selection()
        onPress()
      }}
      style={[styles.row, selected && styles.rowOn]}
    >
      <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
      {icon ? <View style={[styles.icon, selected && styles.iconOn]}>{icon}</View> : null}
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        {children}
      </View>
    </Pressable>
  )
}

const ICON: Partial<Record<FulfillmentMode, typeof Store>> = { pickup: Store, delivery_request: Truck, delivery: Truck, online_appointment: Video, in_person_appointment: MapPin }

/** "How you get it": one row per way the store offers, each with its cost and timing on the row. */
export function FulfilmentPicker({
  modes,
  selected,
  hint,
  onSelect,
}: {
  modes: FulfillmentMode[]
  selected: FulfillmentMode
  hint: (mode: FulfillmentMode) => string | undefined
  onSelect: (mode: FulfillmentMode) => void
}) {
  const { t } = useTranslation("app")
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      <Text style={styles.heading}>{t("marketplace.fulfillment", { defaultValue: "How you get it" })}</Text>
      {modes.map((mode) => {
        const Icon = ICON[mode]
        return (
          <OptionRow
            key={mode}
            selected={selected === mode}
            title={mode === "delivery" ? t("marketplace.ownDelivery", { defaultValue: "Own delivery" }) : t(`marketplace.${mode}`, { defaultValue: mode })}
            hint={hint(mode)}
            icon={Icon ? <Icon size={20} color={selected === mode ? colors.primaryText : colors.muted} strokeWidth={2} /> : undefined}
            onPress={() => onSelect(mode)}
          />
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: 8, marginBottom: 8 },
  heading: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowOn: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.inputEdge, alignItems: "center", justifyContent: "center", marginTop: 1 },
  radioOn: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  icon: { width: 36, height: 36, borderRadius: radius.control, alignItems: "center", justifyContent: "center", backgroundColor: colors.neutralSurface },
  iconOn: { backgroundColor: colors.surface },
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  hint: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
})
