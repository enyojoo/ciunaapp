import { Redirect, Tabs, usePathname, useRouter } from "expo-router"
import { useNeedsCode } from "@/lib/two-step"
import { StyleSheet, View, type ColorValue } from "react-native"
import { Icon } from "@/components/ui/icon"
import type { IconName } from "@/components/ui/icon-registry"
import { useTranslation } from "react-i18next"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useAuth } from "@/lib/auth-context"
import { useChatUnread } from "@/lib/order-chat"
import { useSupportUnread } from "@/lib/support-unread"
import { useTransactions } from "@/lib/use-transactions"
import { needsAction } from "@/lib/transactions"
import {
  TAB_BAR_ICON_SIZE,
  TAB_BAR_LABEL_LINE_HEIGHT,
  TAB_BAR_LABEL_SIZE,
} from "@/lib/layout-metrics"
import { useResponsiveLayout } from "@/lib/responsive-layout"
import { tabMotion } from "@/lib/stack-motion"
import { isTabRootPath, tabBarBottomInset, tabBarHeight, tabBarPaddingTop } from "@/lib/tab-bar-layout"
import { colors } from "@/lib/theme"
import { APP_TAB_ROUTES, useWarmRoutes } from "@/lib/use-warm-routes"

const HOME_HREF = "/(app)/hub" as const

/** The active tab's icon sits in a primary-tint pill; its label is ink. */
function TabIcon({ name, color, focused, fill }: { name: IconName; color: ColorValue; focused: boolean; fill?: boolean }) {
  return (
    <View style={[styles.pill, focused && styles.pillOn]}>
      <Icon name={name} size={TAB_BAR_ICON_SIZE} color={focused ? colors.primaryText : color} filled={fill && focused} />
    </View>
  )
}

export default function AppTabs() {
  const { t } = useTranslation("common")
  const { user, loading, pinUnlocked } = useAuth()
  const { showSidebarShell, isWeb, mode } = useResponsiveLayout()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const pathname = usePathname()
  const chatUnread = useChatUnread(null, Boolean(user))
  const supportUnread = useSupportUnread(Boolean(user))
  // Orders waiting on the customer, the same ones Activity pins under "Needs action".
  const orders = useTransactions(user && pinUnlocked ? user.id : null)
  const waiting = (orders.data ?? []).filter((x) => needsAction(x)).length
  const needsCode = useNeedsCode(user?.id)
  useWarmRoutes(APP_TAB_ROUTES, Boolean(user && pinUnlocked))
  if (!loading && !user) return <Redirect href="/auth/login" />
  if (needsCode) return <Redirect href={"/auth/two-step" as never} />
  if (!loading && user && !pinUnlocked) return <Redirect href="/pin" />

  // Tabs show on the three roots only; deeper hub screens (line, store, product, cart, checkout) cover them.
  const hideTabBar = showSidebarShell || (isWeb && mode !== "mobile") || !isTabRootPath(pathname)
  const badge = (n: number) => (n > 0 ? (n > 9 ? "9+" : String(n)) : undefined)

  // One docked tab bar on every platform (full width, border on top, sits on the bottom edge). iOS 26's system tab bar
  // floats as a pill over the content, so the app uses its own bar on iOS too.
  const bottomInset = tabBarBottomInset(insets.bottom, false)
  const barHeight = tabBarHeight(insets.bottom, false)

  return (
    <Tabs
      screenOptions={{
        ...tabMotion,
        // sceneContainerStyle is read at runtime by the tabs navigator; its typing was dropped in newer versions.
        ...({ sceneContainerStyle: hideTabBar
          ? { flex: 1, minHeight: 0, backgroundColor: colors.paper }
          : {
              flex: 1,
              minHeight: 0,
              backgroundColor: colors.paper,
              paddingBottom: barHeight,
            } } as object),
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarShowLabel: true,
        // The bar has a fixed height and four equal slots: long words ("Mensagens") must not be scaled into an ellipsis.
        tabBarAllowFontScaling: false,
        tabBarLabelPosition: "below-icon",
        tabBarStyle: hideTabBar
          ? { display: "none", height: 0 }
          : {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              borderTopWidth: 1,
              height: barHeight,
              paddingTop: tabBarPaddingTop(),
              paddingBottom: bottomInset,
              overflow: "visible",
            },
        tabBarItemStyle: {
          paddingVertical: 0,
          justifyContent: "center",
          overflow: "visible",
        },
        tabBarLabelStyle: {
          fontSize: TAB_BAR_LABEL_SIZE,
          lineHeight: TAB_BAR_LABEL_LINE_HEIGHT,
          fontWeight: "600",
          marginTop: 2,
          marginBottom: 2,
          overflow: "visible",
        },
        tabBarIconStyle: { width: 56, height: 28, marginBottom: 0 },
      }}
    >
      <Tabs.Screen
        name="hub"
        listeners={{
          tabPress: (e) => {
            const p = pathname.replace(/\/+$/, "") || "/"
            const atHubRoot = p === "/hub" || p === "/"
            if (atHubRoot) return
            const inHub =
              p.startsWith("/hub/") || p === "/food" || p.startsWith("/food/") || p === "/mart" || p.startsWith("/mart/") || p === "/experts" || p.startsWith("/experts/")
            if (!inHub) return
            // Nested hub (line, store, product): Home resets to the grid without remounting when already there.
            e.preventDefault()
            router.replace(HOME_HREF)
          },
        }}
        options={{
          title: t("nav.home", { defaultValue: "Home" }),
          tabBarIcon: ({ color, focused }) => <TabIcon name="home" color={color} focused={focused} fill />,
        }}
      />
      <Tabs.Screen
        name="activities"
        options={{
          title: t("nav.activities", { defaultValue: "Activity" }),
          tabBarBadge: badge(waiting),
          tabBarIcon: ({ color, focused }) => <TabIcon name="activity" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: t("nav.inbox", { defaultValue: "Inbox" }),
          tabBarBadge: badge(chatUnread.count + supportUnread.count),
          tabBarIcon: ({ color, focused }) => <TabIcon name="inbox" color={color} focused={focused} fill />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t("nav.account", { defaultValue: "Account" }),
          tabBarIcon: ({ color, focused }) => <TabIcon name="account" color={color} focused={focused} fill />,
        }}
      />
    </Tabs>
  )
}

const styles = StyleSheet.create({
  pill: { width: 56, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  pillOn: { backgroundColor: colors.primaryTint },
})
