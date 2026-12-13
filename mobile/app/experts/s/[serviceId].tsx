import { useMemo, useState } from "react"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { HubTopBar } from "@/components/hub-top-bar"
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native"
import { Image } from "expo-image"
import { StatusBar } from "expo-status-bar"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { VerifiedBadge } from "@/components/verified-badge"
import { EmptyState } from "@/components/empty-state"
import {
  ExpertServiceCard,
  ServicePriceRow,
  expertBookPath,
  expertProfilePath,
} from "@/components/expert-catalog"
import { PrimaryButton } from "@/components/primary-button"
import { ScreenScroll } from "@/components/screen"
import { SlotPicker } from "@/components/slot-picker"
import { ExpertAvailabilityCard } from "@/components/expert-availability-card"
import { Button } from "@/components/ui/button"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { useExpertSlots } from "@/lib/use-expert-slots"
import { formatCardPrice } from "@/lib/money"
import type { ExpertSlot } from "@/lib/types"
import { useExpertCatalogService, useExpertCatalogServices } from "@/lib/use-expert-catalog-services"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { colors, type as typeSize } from "@/lib/theme"

function ExpertServiceDetailBody() {
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>()
  const id = String(serviceId || "")
  const router = useRouter()
  const { t, i18n } = useTranslation("app")
  const { data: service, loading, error, revalidate } = useExpertCatalogService(id)
  const catalog = useExpertCatalogServices()
  const slots = useExpertSlots(id)
  const [chosen, setChosen] = useState<ExpertSlot | null>(null)
  const notFound = !loading && (Boolean(error) || !service)

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)


  const moreFromExpert = useMemo(() => {
    if (!service) return []
    return (catalog.data || []).filter((s) => s.id !== service.id && s.expert.id === service.expert.id)
  }, [catalog.data, service])

  if (loading) {
    return (
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <StatusBar style="dark" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </ScreenScroll>
    )
  }

  if (notFound || !service) {
    return (
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <StatusBar style="dark" />
        <EmptyState
          title={t("hub.serviceUnavailable", { defaultValue: "This service is currently unavailable." })}
          actionLabel={t("hub.expertsAll", { defaultValue: "All experts" })}
          onAction={() => router.replace("/experts" as never)}
        />
      </ScreenScroll>
    )
  }

  const expert = service.expert
  const minutes = service.default_duration_minutes
  const desc = (service.short_description || "").trim()
  const kind = service.pricing_type === "quote" ? "quote" : service.pricing_type === "hourly" ? "hourly" : "fixed"
  const where = service.fulfillment_type === "in_person" ? "in_person" : service.fulfillment_type === "both" ? "both" : "online"
  const noTimes = !slots.loading && !!slots.data && slots.data.slots.length === 0
  const when = chosen
    ? new Date(chosen.slot_start).toLocaleString(i18n.language, { weekday: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : ""
  const chosenMinutes = chosen ? Math.round((Date.parse(chosen.slot_end) - Date.parse(chosen.slot_start)) / 60000) : 0
  const chosenPrice =
    kind === "hourly" && chosen && service.hourly_rate != null && chosenMinutes > 0
      ? formatCardPrice((Number(service.hourly_rate) * chosenMinutes) / 60, service.hourly_currency)
      : ""
  const whereTitle =
    where === "online"
      ? t("experts.service.online", { defaultValue: "Online" })
      : where === "in_person"
        ? t("experts.service.inPerson", { defaultValue: "In person" })
        : t("experts.service.both", { defaultValue: "Online or in person" })
  const whereBody =
    where === "online"
      ? t("experts.service.onlineBody", { defaultValue: "The meeting link arrives after payment." })
      : where === "in_person"
        ? [expert.city ? t("marketplace.appt.meetsIn", { city: expert.city, defaultValue: "Meets in {{city}}" }) : "", (service.meeting_instructions || "").trim()].filter(Boolean).join(" · ") ||
          t("marketplace.appt.inPersonHint", { defaultValue: "The expert shares the place after payment" })
        : t("experts.service.bothBody", { defaultValue: "You choose online or in person when you check out." }) + (expert.city ? " " + t("marketplace.appt.meetsIn", { city: expert.city, defaultValue: "Meets in {{city}}" }) + "." : "")

  return (
    <View style={{ flex: 1 }}>
      <ScreenScroll edges={["left", "right"]} contentStyle={{ ...NARROW_COLUMN, paddingBottom: 112 }}>
        <StatusBar style="dark" />
        <Text style={styles.title}>{service.title}</Text>
        <Pressable
          onPress={() => router.push(expertProfilePath(expert) as never)}
          accessibilityRole="button"
          accessibilityLabel={expert.display_name}
          style={styles.expertHit}
        >
          {expert.image_url ? (
            <Image source={{ uri: expert.image_url }} style={styles.expertPhoto} contentFit="cover" />
          ) : (
            <View style={styles.expertFallback}>
              <Text style={styles.expertInitial}>{(expert.display_name.trim().charAt(0) || "?").toUpperCase()}</Text>
            </View>
          )}
          <Text style={styles.expertName} numberOfLines={1}>
            {expert.display_name}
          </Text>
          {expert.is_verified ? <VerifiedBadge size={16} kind="expert" /> : null}
        </Pressable>

        <View style={styles.priceBlock}>
          <ServicePriceRow service={service} />
          <Text style={styles.meta}>
            {[
              minutes != null && Number(minutes) > 0 ? t("experts.card.minutes", { count: Number(minutes), defaultValue: "{{count}} min" }) : "",
              kind === "hourly" ? t("experts.service.hourlyNote", { defaultValue: "Price follows the length of the time you pick" }) : "",
              (service.package_label || "").trim(),
            ].filter(Boolean).join(" · ")}
          </Text>
        </View>

        {desc ? <Text style={styles.desc}>{desc}</Text> : null}

        <Text style={styles.sectionHead}>{t("experts.service.how", { defaultValue: "How it works" })}</Text>
        <ListGroup>
          <ListRow title={whereTitle} subtitle={whereBody} chevron={false} />
        </ListGroup>

        {kind === "quote" ? (
          <>
            <Text style={styles.sectionHead}>{t("experts.service.price", { defaultValue: "Price" })}</Text>
            <ListGroup>
              <ListRow
                title={t("experts.service.onRequest", { defaultValue: "Price on request" })}
                subtitle={t("experts.service.onRequestBody", { defaultValue: "The expert agrees the price with you. This service cannot be booked online yet." })}
                chevron={false}
              />
            </ListGroup>
          </>
        ) : (
          <>
            <Text style={styles.sectionHead}>{t("experts.service.pickTime", { defaultValue: "Pick a time" })}</Text>
            {noTimes && expert.slug ? (
              <ExpertAvailabilityCard slug={expert.slug} />
            ) : (
              <SlotPicker slots={slots.data?.slots || []} loading={slots.loading && !slots.data} onConfirm={() => {}} onChosen={setChosen} hideConfirm expertZone={slots.data?.expertTimeZone} />
            )}
          </>
        )}

        {moreFromExpert.length > 0 ? (
          <View style={styles.more}>
            <Text style={styles.moreHeading}>
              {t("hub.cart.moreFromVendor", {
                defaultValue: "More from {{vendor}}",
                vendor: expert.display_name,
              })}
            </Text>
            <View style={styles.grid}>
              {moreFromExpert.map((s) => (
                <ExpertServiceCard key={s.id} service={s} />
              ))}
            </View>
          </View>
        ) : null}
      </ScreenScroll>
      {kind === "quote" ? (
        <StickyActionBar hint={t("experts.service.askHint", { defaultValue: "We pass your question to the expert and reply here." })}>
          <Button
            size="lg"
            label={t("experts.service.askQuote", { defaultValue: "Ask for a quote" })}
            onPress={() =>
              router.push({ pathname: "/support/new", params: { topic: "booking", subject: `${t("experts.service.quoteSubject", { defaultValue: "Quote" })}: ${service.title} · ${expert.display_name}`.slice(0, 120) } } as never)
            }
          />
        </StickyActionBar>
      ) : (
        <StickyActionBar hint={chosen ? chosenPrice ? t("experts.service.priceFor", { price: chosenPrice, minutes: chosenMinutes, defaultValue: "{{price}} for {{minutes}} min" }) : null : noTimes ? null : t("experts.slots.pickTimeHint", { defaultValue: "Pick a time to continue" })}>
          <Button
            size="lg"
            label={chosen ? t("experts.service.bookAt", { when, defaultValue: "Book · {{when}}" }) : t("experts.slots.pickTime", { defaultValue: "Choose a time" })}
            disabled={!chosen}
            onPress={() => chosen && router.push(`${expertBookPath(service.id)}?slot=${encodeURIComponent(chosen.id)}` as never)}
          />
        </StickyActionBar>
      )}
    </View>
  )
}

/** Same top bar as the hub screens. */
export default function ExpertServiceDetailScreen() {
  return (
    <View style={{ flex: 1 }}>
      <HubTopBar backHref="/experts" />
      <ExpertServiceDetailBody />
    </View>
  )
}

const styles = StyleSheet.create({
  center: { paddingVertical: 60, alignItems: "center" },
  title: { fontSize: typeSize.headline, fontWeight: "600", color: colors.text },
  expertHit: { marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", maxWidth: "100%" },
  expertPhoto: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.paper },
  expertFallback: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  expertInitial: { fontSize: typeSize.caption, fontWeight: "700", color: colors.muted },
  expertName: { flexShrink: 1, fontSize: typeSize.body, fontWeight: "500", color: colors.text },
  desc: { marginTop: 4, fontSize: typeSize.body, lineHeight: 22, color: colors.text },
  sectionHead: { marginTop: 24, marginBottom: 10, fontSize: typeSize.headline, fontWeight: "600", color: colors.text },
  meta: { marginTop: 6, fontSize: typeSize.meta, color: colors.muted },
  priceBlock: { marginTop: 20, marginBottom: 16 },
  more: { marginTop: 32 },
  moreHeading: { marginBottom: 14, fontSize: typeSize.headline, fontWeight: "600", color: colors.text },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
})
