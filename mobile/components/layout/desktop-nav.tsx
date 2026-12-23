import { usePathname, useRouter, type Href } from "expo-router"
import { prefetchRoute } from "@/lib/prefetch-route"
import { Grip, History, Home, Inbox } from "lucide-react-native"
import { useTranslation } from "react-i18next"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { SidebarBrandHeader } from "@/components/layout/sidebar-brand-header"
import { useResponsiveLayout } from "@/lib/responsive-layout"
import { colors, shadow, type as typeSize } from "@/lib/theme"

const NAV = [
  { id: "home", href: "/(app)/hub" as Href, match: ["/hub", "/food", "/mart", "/experts", "/send"] },
  { id: "activities", href: "/activities" as Href, match: ["/activities", "/orders"] },
  { id: "inbox", href: "/inbox" as Href, match: ["/inbox", "/support", "/notifications"] },
  { id: "more", href: "/more" as Href, match: ["/more", "/profile", "/addresses", "/verification", "/referrals", "/recipients"] },
] as const

function pathActive(pathname: string, prefixes: readonly string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export function DesktopNav() {
  const { t } = useTranslation("common")
  const pathname = usePathname()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { sidebarWidth, mode } = useResponsiveLayout()
  // Tablet widths get the narrow rail (design card AppResponsive): icon over label, so the content keeps the room.
  const rail = mode === "tablet"

  const items = [
    { ...NAV[0], label: t("nav.home", { defaultValue: "Home" }), icon: Home },
    { ...NAV[1], label: t("nav.activities", { defaultValue: "Activity" }), icon: History },
    { ...NAV[2], label: t("nav.inbox", { defaultValue: "Inbox" }), icon: Inbox },
    { ...NAV[3], label: t("nav.account", { defaultValue: "Account" }), icon: Grip },
  ]

  return (
    <View style={[styles.sidebar, { width: sidebarWidth, paddingBottom: insets.bottom }]}>
      <SidebarBrandHeader rail={rail} />
      <ScrollView
        style={styles.navScroll}
        contentContainerStyle={[styles.navScrollContent, rail && styles.railContent]}
        showsVerticalScrollIndicator={false}
      >
        {items.map((item) => {
          const active = pathActive(pathname, item.match)
          const Icon = item.icon
          return (
            <Pressable
              key={item.id}
              style={[styles.navItem, rail && styles.railItem, active && styles.navItemActive]}
              onHoverIn={() => prefetchRoute(item.href)}
              onPressIn={() => prefetchRoute(item.href)}
              onPress={() => {
                if (active) return
                // Tab roots replace so the sidebar does not stack history.
                router.replace(item.href)
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Icon size={rail ? 20 : 18} color={active ? colors.primary : colors.muted} strokeWidth={active ? 2.25 : 1.75} />
              <Text style={[styles.navLabel, rail && styles.railLabel, active && styles.navLabelActive]} numberOfLines={rail ? 2 : 1}>{item.label}</Text>
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sidebar: {
    width: 256,
    flexShrink: 0,
    alignSelf: "stretch",
    backgroundColor: colors.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.border,
  },
  navScroll: { flex: 1 },
  navScrollContent: {
    paddingHorizontal: 12,
    paddingTop: 20,
    paddingBottom: 16,
    gap: 4,
  },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "transparent",
  },
  railContent: { paddingHorizontal: 6 },
  railItem: { flexDirection: "column", justifyContent: "center", gap: 4, minHeight: 60, paddingHorizontal: 2 },
  railLabel: { fontSize: typeSize.caption, textAlign: "center" },
  navItemActive: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    ...shadow({ opacity: 0.06, radius: 4, offsetY: 1, elevation: 1 }),
  },
  navLabel: { fontSize: typeSize.label, color: colors.muted, fontWeight: "500" },
  navLabelActive: { color: colors.text, fontWeight: "600" },
})
