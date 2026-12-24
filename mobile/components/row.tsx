import { type ReactNode } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { Icon } from "@/components/ui/icon"
import { colors, radius, type as typeSize } from "@/lib/theme"

export function Row({
  label,
  icon,
  onPress,
  trailing,
  last,
  danger,
}: {
  label: string
  icon?: ReactNode
  onPress?: () => void
  trailing?: ReactNode
  last?: boolean
  danger?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.row, !last && styles.border]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text style={[styles.label, danger && styles.labelDanger]}>
        {label}
      </Text>
      <View style={styles.trail}>
        {trailing}
        {onPress ? <Icon name="chevronRight" size={18} color={colors.muted} /> : null}
      </View>
    </Pressable>
  )
}

export function GroupCard({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.wrap}>
      {title ? (
        <Text style={styles.heading} accessibilityRole="header">
          {title.toUpperCase()}
        </Text>
      ) : null}
      <View style={styles.card}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  icon: {
    width: 30,
    height: 30,
    marginRight: 12,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.neutralSurface,
  },
  label: { flex: 1, fontSize: typeSize.body, color: colors.text },
  labelDanger: { color: colors.danger },
  trail: { marginLeft: 8, flexDirection: "row", alignItems: "center", gap: 8 },
  // The same block as ListGroup: white, no outer edge, caption title above.
  wrap: { marginBottom: 20 },
  card: { overflow: "hidden", borderRadius: radius.card, backgroundColor: colors.surface, paddingHorizontal: 16 },
  heading: { marginBottom: 8, marginLeft: 4, fontSize: typeSize.caption, fontWeight: "600", letterSpacing: 0.6, color: colors.muted },
})
