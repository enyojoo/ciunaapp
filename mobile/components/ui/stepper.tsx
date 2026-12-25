import { Pressable, StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { AppText } from "@/components/ui/app-text"
import { DesignIcon } from "@/components/ui/icon"
import { haptic } from "@/lib/haptics"
import { colors, radius } from "@/lib/theme"

/**
 * Quantity control for cart lines and the product bar. At 1 the minus becomes an x that removes the line.
 * `small` sits inside list rows; `large` is as tall as the button beside it in a bottom bar. Each button keeps a 48px target and the new quantity is announced.
 */
export function Stepper({ value, onChange, onRemove, small, large }: { value: number; onChange: (next: number) => void; onRemove?: () => void; small?: boolean; large?: boolean }) {
  const { t } = useTranslation("app")
  const size = small ? 30 : large ? 46 : 36
  const slop = Math.max(0, (48 - size) / 2)
  const button = [styles.button, { width: size, height: size, borderRadius: size / 2 }]
  const last = value <= 1
  const step = (next: number) => {
    haptic.selection()
    if (next <= 0 && onRemove) onRemove()
    else onChange(next)
  }
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => step(value - 1)}
        hitSlop={slop}
        style={button}
        accessibilityRole="button"
        accessibilityLabel={last ? t("hub.cart.remove", { defaultValue: "Remove item" }) : t("hub.cart.decrease", { defaultValue: "Decrease quantity" })}
      >
        <DesignIcon name={last ? "x" : "minus"} size={16} color={colors.text} />
      </Pressable>
      <View accessibilityLiveRegion="polite" style={{ minWidth: small ? 22 : 28 }}>
        <AppText variant="bodyStrong" numeric style={styles.value}>{value}</AppText>
      </View>
      <Pressable onPress={() => step(value + 1)} hitSlop={slop} style={button} accessibilityRole="button" accessibilityLabel={t("hub.cart.increase", { defaultValue: "Increase quantity" })}>
        <DesignIcon name="plus" size={16} color={colors.text} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 2, padding: 3, borderRadius: radius.pill, backgroundColor: colors.fill },
  button: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  value: { textAlign: "center" },
})
