import { StyleSheet, View } from "react-native"
import { BrandLogo } from "@/components/brand-logo"
import { HEADER_HEIGHT } from "@/lib/layout-metrics"
import { colors } from "@/lib/theme"

export function SidebarBrandHeader({ rail = false }: { rail?: boolean }) {
  return (
    <View style={[styles.header, rail && styles.rail]}>
      <BrandLogo height={rail ? 28 : 32} mark={rail} />
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    height: HEADER_HEIGHT,
    minHeight: HEADER_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rail: { paddingHorizontal: 0, justifyContent: "center" },
})
