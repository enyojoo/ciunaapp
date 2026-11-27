import { StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import type { MarketplaceQuote } from "@ciuna/shared"
import { LoadError } from "@/components/load-error"
import { PickupPointPicker } from "@/components/pickup-point-picker"
import { SlotPicker } from "@/components/slot-picker"
import { usePickupSlots } from "@/lib/use-pickup-slots"
import { colors, type as typeSize } from "@/lib/theme"

/**
 * The pickup branch of checkout Details: the point (a list, or one fact card), then the time grid when the point has
 * weekly hours. A point without them (legacy) shows its hours as text and has no time step.
 */
export function PickupSection({
  quote,
  vendorSlug,
  pointId,
  onPoint,
  slotStart,
  onSlot,
  reloadKey,
  pointGone,
}: {
  quote: MarketplaceQuote
  vendorSlug?: string
  /** The chosen point: the buyer's choice, else the one the quote settled on. */
  pointId: string
  onPoint: (id: string) => void
  slotStart: string
  onSlot: (start: string) => void
  /** Changes when a time was just taken, so the list is fetched again. */
  reloadKey: number
  /** The point was switched off while the buyer was checking out. */
  pointGone?: boolean
}) {
  const { t } = useTranslation("app")
  const points = quote.pickupPoints || []
  const point = points.find((p) => p.id === pointId)
  const slots = usePickupSlots({ vendorSlug, line: quote.line, pointId, enabled: !!point?.slotsRequired, reloadKey })
  const showSlots = !!point?.slotsRequired
  return (
    <View style={styles.wrap}>
      <PickupPointPicker points={points} selectedId={pointId || undefined} onSelect={onPoint} unavailable={pointGone} />
      {points.length > 1 && !point ? <Text style={styles.hint}>{t("marketplace.choose", { defaultValue: "Choose an option" })}</Text> : null}
      {showSlots ? (
        slots.error ? (
          <LoadError onRetry={slots.reload} message={t("marketplace.slots.loadError", { defaultValue: "We couldn’t load the pickup times." })} />
        ) : (
          <SlotPicker
            variant="pickup"
            slots={slots.slots}
            loading={slots.loading && !slots.slots.length}
            timeZone={slots.timeZone || point!.timeZone}
            place={[point!.name, quote.title.split(" · ")[0]].filter(Boolean).join(" · ")}
            selected={slotStart}
            onSelect={onSlot}
          />
        )
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  hint: { fontSize: typeSize.meta, color: colors.muted },
})
