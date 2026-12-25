import { usePathname, useRouter, type Href } from "expo-router"
import { prefetchRoute } from "@/lib/prefetch-route"
import { Icon } from "@/components/ui/icon"
import type { IconName } from "@/components/ui/icon-registry"
import { useAuth } from "@/lib/auth-context"
import { useTabBadges } from "@/lib/use-tab-badges"
import { useTranslation } from "react-i18next"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { SidebarBrandHeader } from "@/components/layout/sidebar-brand-header"
import { useResponsiveLayout } from "@/lib/responsive-layout"
import { colors, type as typeSize } from "@/lib/theme"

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
  const { user, pinUnlocked } = useAuth()
  const badges = useTabBadges(user?.id, pinUnlocked)
  const { sidebarWidth, mode } = useResponsiveLayout()
  // Tablet widths get the narrow rail (design card AppResponsive): icon over label, so the content keeps the room.
  const rail = mode === "tablet"

  const items = [
    { ...NAV[0], label: t("nav.home", { defaultValue: "Home" }), icon: "home" as IconName, count: 0 },
    { ...NAV[1], label: t("nav.activities", { defaultValue: "Activity" }), icon: "activity" as IconName, count: badges.activity },
    { ...NAV[2], label: t("nav.inbox", { defaultValue: "Inbox" }), icon: "inbox" as IconName, count: badges.inbox },
    { ...NAV[3], label: t("nav.account", { defaultValue: "Account" }), icon: "account" as IconName, count: 0 },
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
              <Icon name={item.icon} size={22} color={active ? colors.primaryText : colors.muted} />
              <Text style={[styles.navLabel, rail && styles.railLabel, active && styles.navLabelActive]}>{item.label}</Text>
              {item.count > 0 ? (
                <View style={[styles.badge, rail && styles.railBadge]}>
                  <Text style={styles.badgeText}>{item.count > 9 ? "9+" : item.count}</Text>
                </View>
              ) : null}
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
    // The same tint the active tab has on phones.
    backgroundColor: colors.primaryTint,
  },
  badge: { marginLeft: "auto", minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger },
  railBadge: { position: "absolute", top: 4, right: 8, marginLeft: 0 },
  badgeText: { fontSize: 11, fontWeight: "700", color: colors.onPrimary },
  navLabel: { fontSize: typeSize.label, color: colors.muted, fontWeight: "500" },
  navLabelActive: { color: colors.text, fontWeight: "600" },
})
