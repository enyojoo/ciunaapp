import { type ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { AppText } from "@/components/ui/app-text"
import { colors, radius, space } from "@/lib/theme"

/** Green-dot rate chip from MobileSend (`cn-rate`). */
export function SendRateLine({ children, hold, updating }: { children: ReactNode; hold?: string; /** Set while a new rate is being fetched, so amounts never change silently. */ updating?: string }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.pill}>
        <View style={[styles.dot, updating ? styles.dotUpdating : null]} />
        <AppText variant="label" style={styles.rate}>
          {updating ?? children}
        </AppText>
        {hold ? (
          <AppText variant="meta" tone="muted">
            {hold}
          </AppText>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.gutter, paddingTop: space.md },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  dotUpdating: { backgroundColor: colors.warning },
  rate: { color: colors.text },
})