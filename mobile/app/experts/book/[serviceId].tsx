import { useState } from "react"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { StyleSheet, View } from "react-native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { useExpertSlots } from "@/lib/use-expert-slots"
import { BookingCard } from "@/components/booking-card"
import { expertBookPath } from "@/components/expert-catalog"
import { SectionHeader } from "@/components/ui/section-header"
import { useAuth } from "@/lib/auth-context"
import { ScreenScroll } from "@/components/screen"
import { HubTopBar } from "@/components/hub-top-bar"
import { SlotPicker } from "@/components/slot-picker"
import { LoadError } from "@/components/load-error"
import { useToast } from "@/components/toast-provider"
import { StepBar } from "@/components/step-bar"
import { MarketplaceCheckout } from "@/components/marketplace-checkout"
import { Button } from "@/components/ui/button"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import type { ExpertSlot } from "@/lib/types"
import { useExpertCatalogService } from "@/lib/use-expert-catalog-services"

function ExpertBookBody() {
  const { serviceId } = useLocalSearchParams<{ serviceId: string; slot?: string }>(),
    { data, loading, error, revalidate } = useExpertSlots(serviceId),
    { slot: slotParam } = useLocalSearchParams<{ slot?: string }>(),
    [slotId, setSlotId] = useState(String(slotParam || "")),
    [chosen, setChosen] = useState<ExpertSlot | null>(null),
    svc = useExpertCatalogService(serviceId).data,
    { showError } = useToast(),
    { profile } = useAuth(),
    router = useRouter(),
    { t, i18n } = useTranslation("app")
  // Checkout opens as its own screen, so Back (button, swipe or browser) returns to the times.
  const openCheckout = (id: string) => router.push(`${expertBookPath(serviceId)}?slot=${encodeURIComponent(id)}` as never)
  if (slotId) {
    return (
      <MarketplaceCheckout
        source={{ kind: "expert", expertServiceSlotId: slotId }}
        service={svc}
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
      <ScreenScroll edges={["left", "right"]} contentStyle={NARROW_COLUMN}>
        <LoadError onRetry={() => void revalidate()} />
      </ScreenScroll>
    )
  }
  const when = chosen
    ? new Date(chosen.slot_start).toLocaleString(i18n.language, { weekday: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : ""
  // The same steps checkout will show: Details only when there is something to ask, so the bar never promises a step
  // that is then skipped.
  const asksDetails = svc?.fulfillment_type === "both" || !(profile?.first_name || profile?.last_name) || !profile?.phone
  const steps = [
    t("marketplace.progressTime", { defaultValue: "Time" }),
    ...(asksDetails ? [t("marketplace.progressDetails", { defaultValue: "Details" })] : []),
    t("marketplace.progressReview", { defaultValue: "Review" }),
  ]
  return (
    <View style={{ flex: 1 }}>
      <ScreenScroll edges={["left", "right"]} contentStyle={{ ...NARROW_COLUMN, paddingBottom: 112 }}>
        <StepBar steps={steps} active={0} />
        {svc ? <BookingCard service={svc} /> : null}
        <SectionHeader title={t("experts.service.pickTime", { defaultValue: "Pick a time" })} style={styles.sectionHead} />
        <SlotPicker slots={data?.slots || []} loading={loading && !data} onConfirm={openCheckout} onChosen={setChosen} hideConfirm expertZone={data?.expertTimeZone} />
      </ScreenScroll>
      <StickyActionBar hint={chosen ? null : t("experts.slots.pickTimeHint", { defaultValue: "Pick a time to continue" })}>
        <Button
          size="lg"
          label={chosen ? t("experts.slots.continueAt", { when, defaultValue: "Continue · {{when}}" }) : t("experts.slots.pickTime", { defaultValue: "Choose a time" })}
          disabled={!chosen}
          onPress={() => chosen && openCheckout(chosen.id)}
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
  sectionHead: { marginTop: 24 },
})
