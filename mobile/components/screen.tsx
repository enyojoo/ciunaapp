import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { useState, type ReactNode, type Ref } from "react"
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ViewStyle } from "react-native"
import { SafeAreaView, useSafeAreaInsets, type Edge } from "react-native-safe-area-context"
import { useOptionalResponsiveLayout } from "@/lib/responsive-layout"
import { AppText } from "@/components/ui/app-text"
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
  collapsingTitle,
  onScrollY,
}: {
  children: ReactNode
  keyboard?: boolean
  contentStyle?: ViewStyle
  edges?: Edge[]
  /** Lets a screen scroll itself, for example a sticky Book bar that jumps to the services. */
  scrollRef?: Ref<ScrollView>
  /** Root screens with a large title: the compact title to pin at the top once the large one has scrolled away. */
  collapsingTitle?: string
  /** Lets a screen react to scrolling, for example a header that turns solid over a cover photo. */
  onScrollY?: (y: number) => void
}) {
  const [collapsed, setCollapsed] = useState(false)
  const tabContentPadding = useTabContentPadding()
  return (
    <Screen keyboard={keyboard} edges={edges}>
      <ScrollView
        onScroll={
          collapsingTitle || onScrollY
            ? (e) => {
                const y = e.nativeEvent.contentOffset.y
                if (collapsingTitle) setCollapsed(y > COLLAPSE_AT)
                onScrollY?.(y)
              }
            : undefined
        }
        scrollEventThrottle={16}
        ref={scrollRef}
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        // Forms and lists keep a readable column on wide screens; a store page passes its own wider one.
        contentContainerStyle={[styles.content, NARROW_COLUMN, { paddingBottom: tabContentPadding }, contentStyle]}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {collapsingTitle && collapsed ? <CompactTitle title={collapsingTitle} /> : null}
    </Screen>
  )
}

const COLLAPSE_AT = 44

/** Laid over the top of the screen, so showing it never moves the content under it. */
function CompactTitle({ title }: { title: string }) {
  const insets = useSafeAreaInsets()
  const layout = useOptionalResponsiveLayout()
  const top = layout?.showSidebarShell ? 0 : insets.top
  return (
    <View style={[styles.compact, { paddingTop: top, height: top + 48 }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <AppText variant="headline">{title}</AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  compact: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  screen: { flex: 1, minHeight: 0, backgroundColor: colors.paper },
  padded: { paddingHorizontal: 24 },
  flex: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
})
