"use client"
import { Clock, ExternalLink, KeyRound, MapPin } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { Group, Row } from "./detail-parts"
import { mapsUrl, slotRange, type SellerOrder } from "./format"

/** Pickup point, address with an Open in Maps link, the slot, and whether a code is set. The code itself is never shown to the seller. */
export function PickupCard({ order }: { order: SellerOrder }) {
  const { t, locale } = useT()
  const p = order.pickup
  if (!p) return null
  const address = p.address ?? order.delivery.pickupLocation
  return (
    <Group title={t("orders.pickup")}>
      <Row icon={<MapPin aria-hidden />} title={p.pointName ?? address ?? t("orders.noAddress")} meta={p.pointName ? address ?? t("orders.noAddress") : undefined} />
      {address ? <Row icon={<ExternalLink aria-hidden />} title={t("orders.pickup.openMaps")} href={mapsUrl(address)} external /> : null}
      {p.slot ? <Row icon={<Clock aria-hidden />} title={slotRange(p.slot, locale, t)} meta={p.slot.timezone ? t("orders.slot.timezone", { tz: p.slot.timezone }) : t("orders.pickup.slot")} /> : order.delivery.pickupHours ? <Row icon={<Clock aria-hidden />} title={t("orders.pickup.hours", { hours: order.delivery.pickupHours })} /> : null}
      {p.codeRequired ? <Row icon={<KeyRound aria-hidden />} title={<span className="font-medium">{t("orders.pickup.codeSet")}</span>} /> : null}
    </Group>
  )
}
