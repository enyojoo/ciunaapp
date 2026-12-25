import { useRouter } from "expo-router"
import { Icon } from "@/components/ui/icon"
import { useTranslation } from "react-i18next"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { Avatar } from "@/components/avatar"
import { useAuth } from "@/lib/auth-context"
import { HEADER_HEIGHT } from "@/lib/layout-metrics"
import { useResponsiveLayout } from "@/lib/responsive-layout"
import { colors, radius, type as typeSize } from "@/lib/theme"

export function DesktopHeader() {
  const router = useRouter()
  const { t } = useTranslation("app")
  const { profile } = useAuth()
  const { mode } = useResponsiveLayout()
  const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || "Account"

  return (
    <View style={[styles.header, { paddingHorizontal: mode === "tablet" ? 20 : 32 }]}>
      <View style={styles.spacer} />
      <View style={styles.actions}>
        <Pressable onPress={() => router.push("/search" as never)} accessibilityRole="search" accessibilityLabel={t("search.placeholder", { defaultValue: "Search" })} style={styles.iconBtn}>
          <Icon name="search" size={20} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={() => router.push("/referrals")}
          accessibilityRole="button"
          accessibilityLabel={t("dashboard.referEarn", { defaultValue: "Refer & Earn" })}
        >
          <View style={styles.refer}>
            <Icon name="gift" size={16} color={colors.refer} />
            <Text style={styles.referLabel}>{t("dashboard.referShort", { defaultValue: "Refer" })}</Text>
          </View>
        </Pressable>
        <Pressable
          style={styles.avatarButton}
          onPress={() => router.push("/profile")}
          accessibilityRole="button"
          accessibilityLabel={t("dashboard.profileAria", { defaultValue: "Your profile" })}
        >
          <Avatar name={name} size={40} uri={profile?.avatar_url} />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    height: HEADER_HEIGHT,
    minHeight: HEADER_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingHorizontal: 32,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    flexShrink: 0,
  },
  spacer: { flex: 1 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  refer: { height: 36, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.referBg },
  referLabel: { fontSize: typeSize.meta, fontWeight: "700", color: colors.refer },
  avatarButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
})
