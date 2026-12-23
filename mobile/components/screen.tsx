import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { type ReactNode, type Ref } from "react"
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, type ViewStyle } from "react-native"
import { SafeAreaView, type Edge } from "react-native-safe-area-context"
import { useOptionalResponsiveLayout } from "@/lib/responsive-layout"
import { useTabContentPadding } from "@/lib/use-tab-content-padding"
import { colors } from "@/lib/theme"

export function Screen({
  children,
  edges = ["top", "left", "right"],
  keyboard = false,
  padded = false,
  style,
}: {
  children: ReactNode
  edges?: Edge[]
  keyboard?: boolean
  padded?: boolean
  style?: ViewStyle
}) {
  const layout = useOptionalResponsiveLayout()
  const resolvedEdges = layout?.showSidebarShell
    ? edges.filter((edge) => edge !== "top" && edge !== "bottom")
    : edges
  const inner = (
    <SafeAreaView style={[styles.screen, padded && styles.padded, style]} edges={resolvedEdges}>
      {children}
    </SafeAreaView>
  )
  if (!keyboard) return inner
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {inner}
    </KeyboardAvoidingView>
  )
}

export function ScreenScroll({
  children,
  keyboard = false,
  contentStyle,
  /** Pass `["left", "right"]` on a screen rendered under a native header (`headerShown: true`) — the header already owns the top safe area, so the default `"top"` edge would double it up. */
  edges,
  scrollRef,
}: {
  children: ReactNode
  keyboard?: boolean
  contentStyle?: ViewStyle
  edges?: Edge[]
  /** Lets a screen scroll itself, for example a sticky Book bar that jumps to the services. */
  scrollRef?: Ref<ScrollView>
}) {
  const tabContentPadding = useTabContentPadding()
  return (
    <Screen keyboard={keyboard} edges={edges}>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        // Forms and lists keep a readable column on wide screens; a store page passes its own wider one.
        contentContainerStyle={[styles.content, NARROW_COLUMN, { paddingBottom: tabContentPadding }, contentStyle]}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0, backgroundColor: colors.paper },
  padded: { paddingHorizontal: 24 },
  flex: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
})
