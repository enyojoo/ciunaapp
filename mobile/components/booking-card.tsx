import { type ReactNode } from "react"
import { StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Avatar } from "@/components/avatar"
import { ServicePriceRow, ServiceThumb } from "@/components/expert-catalog"
import { Icon, type IconName } from "@/components/ui/icon"
import { VerifiedBadge } from "@/components/verified-badge"
import { sessionWhen } from "@/lib/session-time"
import type { ExpertCatalogService } from "@/lib/types"
import { colors, radius, type as typeSize } from "@/lib/theme"

/**
 * What is being booked, the same card on every step. While a time is being picked it shows the service, the expert,
 * the length, how you meet and the price. On Review pass `slot`, `meet` and `total`: the card then says when, where
 * and how much, each once.
 */
export function BookingCard({
  service,
  title,
  slot,
  meet,
  rows = [],
  total,
}: {
  service?: ExpertCatalogService | null
  /** Shown when the service has not loaded (an old link). */
  title?: string
  slot?: { start: string; end?: string; timezone?: string }
  /** "Online appointment" and what happens next, or the place. */
  meet?: { online: boolean; title: string; note?: string }
  /** Price lines above the total, only when there is something to add up. */
  rows?: { label: string; value: string }[]
  total?: { label: string; value: string }
}) {
  const { t, i18n } = useTranslation("app")
  const when = slot ? sessionWhen(slot, i18n.resolvedLanguage || i18n.language || "en") : null
  const minutes = Number(service?.default_duration_minutes) || 0
  const type = service?.fulfillment_type
  const where =
    type === "in_person"
      ? t("experts.profile.fulfillmentInPerson", { defaultValue: "In person" })
      : type === "both"
        ? t("experts.profile.fulfillmentBoth", { defaultValue: "Online or in person" })
        : t("experts.profile.fulfillmentOnline", { defaultValue: "Online" })
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        {service ? <ServiceThumb service={service} size={56} /> : null}
        <View style={styles.headText}>
          <Text style={styles.title}>{service?.title || title}</Text>
          {service ? (
            <View style={styles.expert}>
              <Avatar name={service.expert.display_name} uri={service.expert.image_url} size={20} />
              <Text style={styles.expertName}>{service.expert.display_name}</Text>
              {service.expert.is_verified ? <VerifiedBadge size={14} kind="expert" /> : null}
            </View>
          ) : null}
        </View>
      </View>

      {when ? (
        <View style={styles.facts}>
          <Fact icon="calendar" title={when.day} note={`${when.time} (${when.zone})`}>
            {when.theirs ? <Text style={styles.note}>{t("experts.booking.theirTime", { time: when.theirs.time, zone: when.theirs.zone, defaultValue: "For the expert: {{time}} ({{zone}})" })}</Text> : null}
          </Fact>
          {meet ? <Fact icon={meet.online ? "globe" : "pin"} title={meet.title} note={meet.note} /> : null}
        </View>
      ) : service ? (
        <View style={styles.strip}>
          <View style={styles.stripFacts}>
            {minutes > 0 ? <Small icon="clock" text={t("experts.card.minutes", { count: minutes, defaultValue: "{{count}} min" })} /> : null}
            <Small icon={type === "in_person" ? "pin" : "globe"} text={where} />
          </View>
          <ServicePriceRow service={service} />
        </View>
      ) : null}

      {total ? (
        <View style={styles.totals}>
          {rows.map((r) => (
            <View key={r.label} style={styles.line}>
              <Text style={styles.lineLabel}>{r.label}</Text>
              <Text style={styles.lineValue}>{r.value}</Text>
            </View>
          ))}
          <View style={styles.line}>
            <Text style={styles.totalLabel}>{total.label}</Text>
            <Text style={styles.totalValue}>{total.value}</Text>
          </View>
        </View>
      ) : null}
    </View>
  )
}

function Fact({ icon, title, note, children }: { icon: IconName; title: string; note?: string; children?: ReactNode }) {
  return (
    <View style={styles.fact}>
      <View style={styles.factIcon}>
        <Icon name={icon} size={18} color={colors.text} strokeWidth={1.8} />
      </View>
      <View style={styles.headText}>
        <Text style={styles.factTitle}>{title}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {children}
      </View>
    </View>
  )
}

function Small({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.small}>
      <Icon name={icon} size={14} color={colors.muted} strokeWidth={2} />
      <Text style={styles.smallText}>{text}</Text>
    </View>
  )
}

const rule = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border } as const

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, backgroundColor: colors.surface, paddingHorizontal: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16 },
  headText: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: typeSize.body, lineHeight: 22, fontWeight: "700", color: colors.text },
  expert: { marginTop: 2, flexDirection: "row", alignItems: "center", gap: 6 },
  expertName: { flexShrink: 1, fontSize: typeSize.meta, fontWeight: "500", color: colors.muted },
  strip: { ...rule, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12, rowGap: 6, paddingVertical: 12 },
  stripFacts: { flexShrink: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14, rowGap: 4 },
  small: { flexDirection: "row", alignItems: "center", gap: 5 },
  smallText: { fontSize: typeSize.meta, color: colors.muted },
  facts: { ...rule, paddingVertical: 14, gap: 14 },
  fact: { flexDirection: "row", gap: 12 },
  factIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
  factTitle: { fontSize: typeSize.body, lineHeight: 20, fontWeight: "600", color: colors.text },
  note: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  totals: { ...rule, paddingVertical: 14, gap: 10 },
  line: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  lineLabel: { flexShrink: 1, fontSize: typeSize.meta, color: colors.muted },
  lineValue: { fontSize: typeSize.meta, color: colors.text, fontVariant: ["tabular-nums"] },
  totalLabel: { flexShrink: 1, fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  totalValue: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
})
