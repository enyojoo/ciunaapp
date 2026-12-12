import { StyleSheet } from "react-native"
import { DesignIcon } from "@/components/ui/icon"
import { PressableScale } from "@/components/ui/pressable-scale"
import { colors, elevation } from "@/lib/theme"

/**
 * The one Back control (`Header back` in the design): a 40 px white circle with a soft raised shadow and the design's
 * back arrow. Every screen's back uses it: NavBar, native stack headers, auth, search and the hub line shell.
 */
export function BackButton({ onPress, label = "Back" }: { onPress?: () => void; label?: string }) {
  return (
    <PressableScale onPress={onPress} haptics scaleTo={0.92} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={styles.btn}>
      <DesignIcon name="back" size={22} color={colors.text} />
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  btn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, ...elevation.raised },
})
