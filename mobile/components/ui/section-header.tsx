import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { AppText } from "@/components/ui/app-text"
import { haptic } from "@/lib/haptics"
import { space } from "@/lib/theme"

/** Title on the left, optional text action on the right ("See all"). Sits on paper between blocks. */
export function SectionHeader({ title, actionLabel, onAction, style }: { title: string; actionLabel?: string; onAction?: () => void; /** Margins where the surrounding layout sets the spacing. */ style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.row, style]}>
      <AppText variant="headline" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable
          onPress={() => {
            haptic.selection()
            onAction()
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <AppText variant="label" tone="primary">
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: space.md, gap: space.md },
  title: { flexShrink: 1 },
})
