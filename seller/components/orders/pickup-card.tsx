"use client"
import { MapPin, ExternalLink, KeyRound } from "@ciuna/ui-web"
import { Card, CardBody, CardHeader } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { mapsUrl, slotRange, type SellerOrder } from "./format"

/** Pickup point, address with an Open in Maps link, the slot, and whether a code is set. The code itself is never shown to the seller. */
export function PickupCard({ order }: { order: SellerOrder }) {
  const { t, locale } = useT()
  const p = order.pickup
  if (!p) return null
  const address = p.address ?? order.delivery.pickupLocation
  return (
    <Card>
      <CardHeader title={t("orders.pickup")} />
      <CardBody className="space-y-2 text-[15px]">
        {p.pointName ? <p className="font-semibold">{p.pointName}</p> : null}
        <p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden /><span>{address ?? t("orders.noAddress")}</span></p>
        {address ? <a href={mapsUrl(address)} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-2 rounded-lg font-semibold text-primary-text underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"><ExternalLink className="size-4" aria-hidden />{t("orders.pickup.openMaps")}</a> : null}
        {p.slot ? (
          <div>
            <p className="text-sm text-muted">{t("orders.pickup.slot")}</p>
            <p className="font-medium">{slotRange(p.slot, locale, t)}</p>
            {p.slot.timezone ? <p className="text-sm text-muted">{t("orders.slot.timezone", { tz: p.slot.timezone })}</p> : null}
          </div>
        ) : order.delivery.pickupHours ? <p className="text-sm text-muted">{t("orders.pickup.hours", { hours: order.delivery.pickupHours })}</p> : null}
        {p.codeRequired ? <p className="flex items-center gap-2 text-sm text-muted"><KeyRound className="size-4 shrink-0" aria-hidden />{t("orders.pickup.codeSet")}</p> : null}
      </CardBody>
    </Card>
  )
}
