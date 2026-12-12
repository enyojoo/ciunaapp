import { StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { AppText } from "@/components/ui/app-text"
import { Skeleton } from "@/components/ui/skeleton"
import { colors, radius } from "@/lib/theme"

/**
 * Stable pay frame while the payment attempt and widget boot. It is a skeleton in the shape of the form, never a
 * "Loading" message. `hint` is only for a real instruction ("Complete the details above to continue."); the loading
 * state itself stays silent on screen and is announced to screen readers through the accessibility label.
 */
export function OnlinePaySkeleton({ hint }: { hint?: string }) {
  const { t } = useTranslation("app")
  const label = t("hub.pay.loading", { defaultValue: "Loading secure payment" })

  return (
    <View style={styles.frame} accessibilityRole="progressbar" accessibilityLabel={hint ? undefined : label}>
      <Skeleton height={52} rounded={radius.control} />
      <View style={styles.row}>
        <Skeleton height={52} rounded={radius.control} style={styles.half} />
        <Skeleton height={52} rounded={radius.control} style={styles.half} />
      </View>
      <Skeleton height={52} rounded={radius.control} />
      {hint ? (
        <AppText variant="meta" tone="muted" style={styles.hint}>
          {hint}
        </AppText>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  frame: {
    minHeight: 280,
    width: "100%",
    alignSelf: "stretch",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 24,
    borderRadius: radius.row,
    backgroundColor: colors.paper,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
  hint: { textAlign: "center", marginTop: 4 },
})
