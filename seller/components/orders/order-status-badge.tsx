"use client"
import { StatusBadge } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { isNotCollected, STATUS_LABEL_KEY, type SellerOrder } from "./format"

/**
 * The status word for an order. A pickup order that is packed says Ready for pickup, and one nobody collected says Not collected
 * (amber, never red); everything else uses the order status. The list card and the detail page both use this so they agree.
 */
export function OrderStatusBadge({ order }: { order: SellerOrder }) {
  const { t } = useT()
  const live = order.status === "new" || order.status === "accepted" || order.status === "preparing"
  const notCollected = isNotCollected(order)
  const ready = !!order.pickup?.readyAt && live && !notCollected
  return (
    <span className="shrink-0 whitespace-nowrap">
      {notCollected ? <StatusBadge status="preparing" label={t("orders.notCollected")} /> : ready ? <StatusBadge status="ready" label={t("orders.ready")} /> : <StatusBadge status={order.status} label={t(STATUS_LABEL_KEY[order.status])} />}
    </span>
  )
}
