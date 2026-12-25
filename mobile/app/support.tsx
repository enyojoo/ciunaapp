import { useMemo, useState } from "react"
import { Linking, Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Search } from "@/components/ui/line-icons"
import { AppTextInput } from "@/components/app-text-input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { HeroCard } from "@/components/ui/hero-card"
import { Icon, type IconName } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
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

  const [query, setQuery] = useState("")
  const q = query.trim().toLowerCase()
  const found = q ? faqItems.filter((f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)) : []
  const topics = [
    { topic: "transfer", icon: "send" as const, label: t("support.topicRows.transfer", { defaultValue: "Sending money" }) },
    { topic: "order", icon: "mart" as const, label: t("support.topicRows.order", { defaultValue: "Orders and delivery" }) },
    { topic: "booking", icon: "experts" as const, label: t("support.topicRows.booking", { defaultValue: "Experts and bookings" }) },
    { topic: "account", icon: "verified" as const, label: t("support.topicRows.account", { defaultValue: "Verification and limits" }) },
  ]
  const well = (name: IconName) => (
    <IconWell>
      <Icon name={name} size={18} color={colors.neutralText} />
    </IconWell>
  )

  return (
    <ScreenScroll edges={["left", "right"]}>
      <HeroCard eyebrow={t("support.replyTime", { defaultValue: "We reply here and by push" })} style={styles.hero}>
        <Text style={styles.heroTitle}>{t("support.needHand", { defaultValue: "Need a hand?" })}</Text>
        <View style={styles.heroBtn}>
          <Button size="sm" fullWidth={false} label={t("support.messageUs", { defaultValue: "Message us" })} onPress={() => router.push("/support/new" as never)} />
        </View>
      </HeroCard>

      <View style={styles.search}>
        <Icon name="search" size={16} color={colors.muted} />
        <AppTextInput value={query} onChangeText={setQuery} placeholder={t("support.searchHelp", { defaultValue: "Search help" })} placeholderTextColor={colors.subtle} style={styles.searchInput} />
      </View>

      {q ? (
        found.length > 0 ? (
          <GroupCard title={t("support.results", { defaultValue: "Results" })}>
            {found.map((item, i) => {
              const open = expanded === i
              return (
                <View key={i} style={[styles.faqItem, i < found.length - 1 && styles.border]}>
                  <Pressable style={styles.faqHead} onPress={() => setExpanded(open ? null : i)}>
                    <Text style={styles.faqQ}>{item.q}</Text>
                    {open ? <Icon name="minus" size={16} color={colors.muted} strokeWidth={2} /> : <Icon name="plus" size={16} color={colors.muted} strokeWidth={2} />}
                  </Pressable>
                  {open ? <Text style={styles.faqA}>{item.a}</Text> : null}
                </View>
              )
            })}
          </GroupCard>
        ) : (
          <View style={styles.noResult}>
            <Text style={styles.contactTitle}>{t("support.noResults", { defaultValue: "No help article matches" })}</Text>
            <Text style={styles.contactSub}>{t("support.noResultsHint", { defaultValue: "Message us and we will help." })}</Text>
          </View>
        )
      ) : (
        <>
          <ListGroup title={t("support.topicsShort", { defaultValue: "Topics" })}>
            {topics.map((x) => (
              <ListRow key={x.topic} leading={well(x.icon)} title={x.label} onPress={() => router.push({ pathname: "/support/new", params: { topic: x.topic } } as never)} />
            ))}
          </ListGroup>
          <ListGroup>
            <ListRow
              leading={well("document")}
              title={t("support.req.myRequests", { defaultValue: "My requests" })}
              trailing={unread ? <Badge label={t("support.newReply", { defaultValue: "New reply" })} tone="warning" /> : undefined}
              onPress={() => router.push("/support/requests" as never)}
            />
          </ListGroup>

          <GroupCard title={t("support.faqTitle")}>
            {faqItems.map((item, i) => {
              const open = expanded === i
              return (
                <View key={i} style={[styles.faqItem, i < faqItems.length - 1 && styles.border]}>
                  <Pressable style={styles.faqHead} onPress={() => setExpanded(open ? null : i)}>
                    <Text style={styles.faqQ}>{item.q}</Text>
                    {open ? <Icon name="minus" size={16} color={colors.muted} strokeWidth={2} /> : <Icon name="plus" size={16} color={colors.muted} strokeWidth={2} />}
                  </Pressable>
                  {open ? <Text style={styles.faqA}>{item.a}</Text> : null}
                </View>
              )
            })}
          </GroupCard>

          <ListGroup>
            <ListRow leading={well("document")} title={t("support.emailSupport")} subtitle={BRAND.email} onPress={() => void Linking.openURL(`mailto:${BRAND.email}?subject=Support Request`)} />
            <ListRow leading={well("clock")} title={t("support.hoursTitle")} subtitle={t("support.hoursBody")} wrap chevron={false} />
          </ListGroup>
        </>
      )}
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  hero: { marginBottom: 12 },
  heroBtn: { marginTop: 12, alignSelf: "flex-start" },
  search: { flexDirection: "row", alignItems: "center", gap: 8, height: 48, paddingHorizontal: 14, marginBottom: 12, borderRadius: radius.row, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  searchInput: { flex: 1, fontSize: typeSize.body, color: colors.text },
  noResult: { padding: 20, alignItems: "center", gap: 4 },
  heroIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  heroTitle: { fontSize: 22, lineHeight: 28, fontWeight: "700", color: colors.onPrimary },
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
