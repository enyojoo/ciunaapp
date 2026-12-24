"use client"

import { t, tn } from "@/lib/i18n"
import { formatDateTime } from "@/components/merchants/merchant-lib"
import { modeLabel, pickupCodeState, slotText } from "./logistics-lib"

const TONE = { success: "text-success-text", warning: "rounded-md bg-warning-surface px-3 py-2 text-warning-text", muted: "text-muted-foreground" } as const
const when = (iso?: string | null) => formatDateTime(iso)

/** Fulfilment blocks for the Office order detail: pickup point and slot, pickup code state, buyer request, delivery arrangement. */
export function OrderLogistics({ order, events }: { order: any; events: any[] }) {
  const mode: string = order.fulfillment_mode
  const snap = order.snapshot || {}
  const slot = slotText(order.pickup_slot_start, order.pickup_slot_end, snap.pickupTimeZone)
  const code = pickupCodeState(order, events)
  const d = order.delivery
  const arrangedEvent = events.find((e) => e.kind === "delivery_arranged")
  const changes = events.filter((e) => e.kind === "delivery_updated")
  const who = (e: any) => (e?.actor_id ? t("seller {id}", { id: String(e.actor_id).slice(0, 8) }) : t("the seller"))
  return (
    <div className="space-y-3 rounded-lg border p-3 text-sm">
      <p className="font-medium">{t("Fulfilment: {mode}", { mode: modeLabel(mode) })}</p>
      {mode === "pickup" && (
        <>
          <dl className="grid grid-cols-3 gap-x-2 gap-y-1">
            <dt className="text-muted-foreground">{t("Point")}</dt>
            <dd className="col-span-2">{snap.pickupPointName || snap.pickupLocation || "-"}</dd>
            {snap.pickupPointName && snap.pickupLocation && (
              <>
                <dt className="text-muted-foreground">{t("Address")}</dt>
                <dd className="col-span-2">{snap.pickupLocation}</dd>
              </>
            )}
            <dt className="text-muted-foreground">{t("Slot")}</dt>
            <dd className="col-span-2 tabular-nums">{slot ? `${slot.day}, ${slot.time} (${slot.zone})` : t("No slot (store without hours)")}</dd>
          </dl>
          {code && (
            <div>
              <p className="text-muted-foreground">{t("Pickup code")}</p>
              <p className={TONE[code.tone]} role={code.tone === "warning" ? "status" : undefined}>{code.text}</p>
            </div>
          )}
        </>
      )}
      {mode === "delivery_request" && (
        <>
          <dl className="grid grid-cols-3 gap-x-2 gap-y-1">
            <dt className="text-muted-foreground">{t("Address")}</dt>
            <dd className="col-span-2">{snap.deliveryAddressLine || "-"}</dd>
            <dt className="text-muted-foreground">{t("Phone")}</dt>
            <dd className="col-span-2">{snap.contactPhone || "-"}</dd>
            <dt className="text-muted-foreground">{t("Window")}</dt>
            <dd className="col-span-2 capitalize">{t(`${String(snap.deliveryWindow || "any").replace(/_/g, " ")}##hub`)}</dd>
            {snap.deliveryNote && (
              <>
                <dt className="text-muted-foreground">{t("Note##order")}</dt>
                <dd className="col-span-2">{snap.deliveryNote}</dd>
              </>
            )}
          </dl>
          <div>
            <p className="font-medium">{t("Delivery arrangement")}</p>
            {!d ? (
              <p className="mt-1 rounded-md bg-warning-surface px-3 py-2 text-warning-text" role="status">{t("Not arranged yet. Only the seller can enter the carrier.")}</p>
            ) : (
              <dl className="mt-1 grid grid-cols-3 gap-x-2 gap-y-1">
                <dt className="text-muted-foreground">{t("Carrier")}</dt>
                <dd className="col-span-2">{d.carrier}</dd>
                <dt className="text-muted-foreground">{t("Cost")}</dt>
                <dd className="col-span-2 tabular-nums">
                  {d.feeAmount != null ? `${d.feeAmount} ${d.feeCurrency || ""}` : t("Not given")}
                  <span className="text-muted-foreground"> · {t("paid by the buyer to the carrier, not in the order total")}</span>
                </dd>
                <dt className="text-muted-foreground">{t("Expected")}</dt>
                <dd className="col-span-2">{d.etaText || "-"}</dd>
                <dt className="text-muted-foreground">{t("Tracking")}</dt>
                <dd className="col-span-2 break-all">
                  {d.trackingUrl && /^https?:\/\//i.test(d.trackingUrl) ? <a className="text-primary-text underline" href={d.trackingUrl} target="_blank" rel="noreferrer">{d.trackingUrl}</a> : d.trackingUrl || "-"}
                  {d.trackingRef ? ` · ${d.trackingRef}` : ""}
                </dd>
                {d.note && (
                  <>
                    <dt className="text-muted-foreground">{t("Note to buyer")}</dt>
                    <dd className="col-span-2">{d.note}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">{t("Entered")}</dt>
                <dd className="col-span-2">{t("{date} by {who}", { date: when(d.arrangedAt), who: who(arrangedEvent) })}</dd>
                {d.updatedAt && d.updatedAt !== d.arrangedAt && (
                  <>
                    <dt className="text-muted-foreground">{t("Last change")}</dt>
                    <dd className="col-span-2">{changes.length ? tn(changes.length, "{date} by {who} ({n} change on the timeline)", "{date} by {who} ({n} changes on the timeline)", { date: when(d.updatedAt), who: who(changes[0]) }) : when(d.updatedAt)}</dd>
                  </>
                )}
              </dl>
            )}
          </div>
        </>
      )}
      {mode === "delivery" && <p className="text-muted-foreground">{snap.deliveryAddressLine || t("Zone delivery, set up by the seller.")}</p>}
    </div>
  )
}
