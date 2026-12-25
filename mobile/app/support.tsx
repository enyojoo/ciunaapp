import { Linking, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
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
import { ScreenScroll } from "@/components/screen"
import { BRAND } from "@ciuna/shared"
import { colors } from "@/lib/theme"

export default function SupportScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { user } = useAuth()
  // The dot shows when a reply from support is waiting.
  const { data: unread, revalidate } = useCachedQuery<number>(
    user ? `ciuna_support_unread_${user.id}` : null,
    async () => (await authJson<{ count: number }>("/api/support/unread")).count,
    { ttlMs: 30_000 },
  )
  useFocusRevalidate(revalidate)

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

      <ListGroup>
        <ListRow leading={well("inbox")} title={t("support.emailSupport")} subtitle={BRAND.email} onPress={() => void Linking.openURL(`mailto:${BRAND.email}?subject=Support Request`)} />
        <ListRow leading={well("clock")} title={t("support.hoursTitle")} subtitle={t("support.hoursBody")} wrap chevron={false} />
      </ListGroup>
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  hero: { marginBottom: 12 },
  heroBtn: { marginTop: 12, alignSelf: "flex-start" },
  heroTitle: { fontSize: 22, lineHeight: 28, fontWeight: "700", color: colors.onPrimary },
})
