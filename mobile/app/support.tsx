import { useMemo, useState } from "react"
import { Linking, Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { ChevronRight, Clock, Mail, MessageSquare, Minus, Plus } from "lucide-react-native"
import { useRouter } from "expo-router"
import { useAuth } from "@/lib/auth-context"
import { authJson } from "@/lib/social-api"
import { useCachedQuery } from "@/lib/use-cached-query"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { GroupCard } from "@/components/row"
import { ScreenScroll } from "@/components/screen"
import { BRAND } from "@ciuna/shared"
import { colors, radius, type as typeSize } from "@/lib/theme"

export default function SupportScreen() {
  const { t } = useTranslation("app")
  const [expanded, setExpanded] = useState<number | null>(null)
  const router = useRouter()
  const { user } = useAuth()
  // The dot shows when a reply from support is waiting.
  const { data: unread, revalidate } = useCachedQuery<number>(
    user ? `ciuna_support_unread_${user.id}` : null,
    async () => (await authJson<{ count: number }>("/api/support/unread")).count,
    { ttlMs: 30_000 },
  )
  useFocusRevalidate(revalidate)

  const faqItems = useMemo(
    () => [
      { q: t("support.faq1q"), a: t("support.faq1a") },
      { q: t("support.faq2q"), a: t("support.faq2a") },
      { q: t("support.faq3q"), a: t("support.faq3a") },
    ],
    [t],
  )

  return (
    <ScreenScroll edges={["left", "right"]}>
      <Pressable style={styles.hero} onPress={() => router.push("/support/new" as never)} accessibilityRole="button">
        <View style={styles.heroIcon}>
          <MessageSquare size={20} color={colors.primaryText} strokeWidth={2} />
        </View>
        <View style={styles.contactBody}>
          <Text style={styles.heroTitle}>{t("support.messageUs", { defaultValue: "Message us" })}</Text>
          <Text style={styles.contactSub}>{t("support.messageUsHint", { defaultValue: "We reply here and by push." })}</Text>
        </View>
        <ChevronRight size={18} color={colors.muted} strokeWidth={2.2} />
      </Pressable>

      <GroupCard>
        <Pressable style={styles.contactRow} onPress={() => router.push("/support/requests" as never)} accessibilityRole="button">
          <View style={styles.contactIcon}>
            <MessageSquare size={18} color={colors.primary} strokeWidth={2} />
            {unread ? <View style={styles.dot} /> : null}
          </View>
          <View style={styles.contactBody}>
            <Text style={styles.contactTitle}>{t("support.req.myRequests", { defaultValue: "My requests" })}</Text>
            <Text style={styles.contactSub}>{t("support.req.myRequestsHint", { defaultValue: "Write to us and follow the answers here" })}</Text>
          </View>
          <ChevronRight size={18} color={colors.muted} strokeWidth={2.2} />
        </Pressable>
      </GroupCard>

      <GroupCard title={t("support.topicsTitle", { defaultValue: "Help with" })}>
        {(["transfer", "order", "booking", "account"] as const).map((topic, i, all) => (
          <Pressable key={topic} style={[styles.contactRow, i < all.length - 1 && styles.border]} onPress={() => router.push({ pathname: "/support/new", params: { topic } } as never)} accessibilityRole="button">
            <View style={styles.contactBody}>
              <Text style={styles.contactTitle}>{t(`support.req.topic_${topic}`, { defaultValue: topic })}</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} strokeWidth={2.2} />
          </Pressable>
        ))}
      </GroupCard>

      <GroupCard title={t("support.faqTitle")}>
        {faqItems.map((item, i) => {
          const open = expanded === i
          return (
            <View key={i} style={[styles.faqItem, i < faqItems.length - 1 && styles.border]}>
              <Pressable style={styles.faqHead} onPress={() => setExpanded(open ? null : i)}>
                <Text style={styles.faqQ}>{item.q}</Text>
                {open ? (
                  <Minus size={16} color={colors.muted} strokeWidth={2} />
                ) : (
                  <Plus size={16} color={colors.muted} strokeWidth={2} />
                )}
              </Pressable>
              {open ? <Text style={styles.faqA}>{item.a}</Text> : null}
            </View>
          )
        })}
      </GroupCard>

      <GroupCard title={t("support.getInTouch")}>
        <Pressable style={styles.contactRow} onPress={() => void Linking.openURL(`mailto:${BRAND.email}?subject=Support Request`)}>
          <View style={styles.contactIcon}>
            <Mail size={18} color={colors.primary} strokeWidth={2} />
          </View>
          <View style={styles.contactBody}>
            <Text style={styles.contactTitle}>{t("support.emailSupport")}</Text>
            <Text style={styles.contactSub}>{BRAND.email}</Text>
          </View>
        </Pressable>
      </GroupCard>

      <GroupCard>
        <View style={styles.hoursRow}>
          <Clock size={16} color={colors.text} strokeWidth={2} />
          <Text style={styles.hoursTitle}>{t("support.hoursTitle")}</Text>
        </View>
        <Text style={styles.hoursBody}>{t("support.hoursBody")}</Text>
      </GroupCard>
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, marginBottom: 12, borderRadius: radius.card, backgroundColor: colors.primaryTint },
  heroIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  heroTitle: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  contactRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 12 },
  contactIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.heroBody,
  },
  contactBody: { flex: 1 },
  dot: { position: "absolute", top: 2, right: 2, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.surface },
  contactTitle: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  contactSub: { marginTop: 2, fontSize: typeSize.caption, color: colors.muted },
  faqItem: { paddingVertical: 12 },
  faqHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 32 },
  faqQ: { flex: 1, marginRight: 12, fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  faqA: { marginTop: 8, fontSize: typeSize.meta, lineHeight: 20, color: colors.muted },
  hoursRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 14 },
  hoursTitle: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  hoursBody: { marginTop: 8, paddingBottom: 14, fontSize: typeSize.meta, lineHeight: 20, color: colors.muted },
})
