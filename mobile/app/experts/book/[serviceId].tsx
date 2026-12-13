import { useState } from "react"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { StyleSheet, Text, View } from "react-native"
import { useLocalSearchParams } from "expo-router"
import { useTranslation } from "react-i18next"
import { useExpertSlots } from "@/lib/use-expert-slots"
import { ScreenScroll } from "@/components/screen"
import { HubTopBar } from "@/components/hub-top-bar"
import { SlotPicker } from "@/components/slot-picker"
import { LoadError } from "@/components/load-error"
import { useToast } from "@/components/toast-provider"
import { StepBar } from "@/components/step-bar"
import { MarketplaceCheckout } from "@/components/marketplace-checkout"
import { Button } from "@/components/ui/button"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { formatCardPrice } from "@/lib/money"
import type { ExpertSlot } from "@/lib/types"
import { useExpertCatalogService } from "@/lib/use-expert-catalog-services"
import { colors, type as typeSize } from "@/lib/theme"

function ExpertBookBody() {
  const { serviceId } = useLocalSearchParams<{ serviceId: string; slot?: string }>(),
    { data, loading, error, revalidate } = useExpertSlots(serviceId),
    { slot: slotParam } = useLocalSearchParams<{ slot?: string }>(),
    [slotId, setSlotId] = useState(String(slotParam || "")),
    [chosen, setChosen] = useState<ExpertSlot | null>(null),
    svc = useExpertCatalogService(serviceId).data,
    { showError } = useToast(),
    { t, i18n } = useTranslation("app")
  if (slotId) {
    return (
      <MarketplaceCheckout
        source={{ kind: "expert", expertServiceSlotId: slotId }}
        onSlotUnavailable={() => {
          setSlotId("")
          void revalidate()
          showError(t("marketplace.errors.SLOT_UNAVAILABLE", { defaultValue: "This appointment is no longer available. Choose another time." }))
        }}
      />
    )
  }
  if (error && !data) {
    return (
      <ScreenScroll contentStyle={NARROW_COLUMN}>
        <LoadError onRetry={() => void revalidate()} />
      </ScreenScroll>
    )
  }
  const price =
    svc?.pricing_type === "fixed" && svc.fixed_amount != null
      ? formatCardPrice(svc.fixed_amount, svc.fixed_currency)
      : svc?.pricing_type === "hourly" && svc.hourly_rate != null
        ? formatCardPrice(svc.hourly_rate, svc.hourly_currency) + t("experts.card.perHour", { defaultValue: "/hr" })
        : ""
  const minutes = Number(svc?.default_duration_minutes) || 0
  const meta = [minutes > 0 ? t("experts.card.minutes", { count: minutes, defaultValue: "{{count}} min" }) : "", svc?.fulfillment_type === "in_person" ? t("experts.profile.fulfillmentInPerson", { defaultValue: "In person" }) : svc?.fulfillment_type === "both" ? t("experts.profile.fulfillmentBoth", { defaultValue: "Online or in person" }) : t("experts.profile.fulfillmentOnline", { defaultValue: "Online" })].filter(Boolean).join(" · ")
  const when = chosen
    ? new Date(chosen.slot_start).toLocaleString(i18n.language, { weekday: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : ""
  return (
    <View style={{ flex: 1 }}>
      <ScreenScroll contentStyle={{ ...NARROW_COLUMN, paddingBottom: 112 }}>
        <StepBar steps={[t("marketplace.progressTime", { defaultValue: "Time" }), t("marketplace.progressDetails", { defaultValue: "Details" }), t("marketplace.progressReview", { defaultValue: "Review" })]} active={0} />
        <SlotPicker slots={data?.slots || []} loading={loading && !data} onConfirm={setSlotId} onChosen={setChosen} hideConfirm expertZone={data?.expertTimeZone} />
        {svc ? (
          <View style={styles.summary}>
            <ListGroup>
              <ListRow title={svc.title} subtitle={meta} value={price} chevron={false} />
            </ListGroup>
          </View>
        ) : null}
      </ScreenScroll>
      <StickyActionBar hint={chosen ? null : t("experts.slots.pickTimeHint", { defaultValue: "Pick a time to continue" })}>
        <Button
          size="lg"
          label={chosen ? t("experts.slots.continueAt", { when, defaultValue: "Continue · {{when}}" }) : t("experts.slots.pickTime", { defaultValue: "Choose a time" })}
          disabled={!chosen}
          onPress={() => chosen && setSlotId(chosen.id)}
        />
      </StickyActionBar>
    </View>
  )
}

/** Same top bar as the hub screens, titled for the step. */
export default function ExpertBookScreen() {
  const { t } = useTranslation("app")
  return (
    <View style={{ flex: 1 }}>
      <HubTopBar backHref="/experts" title={t("experts.profile.bookSession", { defaultValue: "Book a session" })} />
      <ExpertBookBody />
    </View>
  )
}

const styles = StyleSheet.create({
  summary: { marginTop: 20 },
  title: { fontSize: typeSize.title, fontWeight: "700", letterSpacing: -0.3, color: colors.text, marginBottom: 4 },
  sub: { fontSize: typeSize.body, color: colors.muted, marginBottom: 16 },
})
