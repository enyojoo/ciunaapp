"use client"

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
  const who = (e: any) => (e?.actor_id ? `seller ${String(e.actor_id).slice(0, 8)}` : "the seller")
  return (
    <div className="space-y-3 rounded-lg border p-3 text-sm">
      <p className="font-medium">Fulfilment: {modeLabel(mode)}</p>
      {mode === "pickup" && (
        <>
          <dl className="grid grid-cols-3 gap-x-2 gap-y-1">
            <dt className="text-muted-foreground">Point</dt>
            <dd className="col-span-2">{snap.pickupPointName || snap.pickupLocation || "-"}</dd>
            {snap.pickupPointName && snap.pickupLocation && (
              <>
                <dt className="text-muted-foreground">Address</dt>
                <dd className="col-span-2">{snap.pickupLocation}</dd>
              </>
            )}
            <dt className="text-muted-foreground">Slot</dt>
            <dd className="col-span-2 tabular-nums">{slot ? `${slot.day}, ${slot.time} (${slot.zone})` : "No slot (store without hours)"}</dd>
          </dl>
          {code && (
            <div>
              <p className="text-muted-foreground">Pickup code</p>
              <p className={TONE[code.tone]} role={code.tone === "warning" ? "status" : undefined}>{code.text}</p>
            </div>
          )}
        </>
      )}
      {mode === "delivery_request" && (
        <>
          <dl className="grid grid-cols-3 gap-x-2 gap-y-1">
            <dt className="text-muted-foreground">Address</dt>
            <dd className="col-span-2">{snap.deliveryAddressLine || "-"}</dd>
            <dt className="text-muted-foreground">Phone</dt>
            <dd className="col-span-2">{snap.contactPhone || "-"}</dd>
            <dt className="text-muted-foreground">Window</dt>
            <dd className="col-span-2 capitalize">{String(snap.deliveryWindow || "any").replace(/_/g, " ")}</dd>
            {snap.deliveryNote && (
              <>
                <dt className="text-muted-foreground">Note</dt>
                <dd className="col-span-2">{snap.deliveryNote}</dd>
              </>
            )}
          </dl>
          <div>
            <p className="font-medium">Delivery arrangement</p>
            {!d ? (
              <p className="mt-1 rounded-md bg-warning-surface px-3 py-2 text-warning-text" role="status">Not arranged yet. Only the seller can enter the carrier.</p>
            ) : (
              <dl className="mt-1 grid grid-cols-3 gap-x-2 gap-y-1">
                <dt className="text-muted-foreground">Carrier</dt>
                <dd className="col-span-2">{d.carrier}</dd>
                <dt className="text-muted-foreground">Cost</dt>
                <dd className="col-span-2 tabular-nums">
                  {d.feeAmount != null ? `${d.feeAmount} ${d.feeCurrency || ""}` : "Not given"}
                  <span className="text-muted-foreground"> · paid by the buyer to the carrier, not in the order total</span>
                </dd>
                <dt className="text-muted-foreground">Expected</dt>
                <dd className="col-span-2">{d.etaText || "-"}</dd>
                <dt className="text-muted-foreground">Tracking</dt>
                <dd className="col-span-2 break-all">
                  {d.trackingUrl && /^https?:\/\//i.test(d.trackingUrl) ? <a className="text-primary-text underline" href={d.trackingUrl} target="_blank" rel="noreferrer">{d.trackingUrl}</a> : d.trackingUrl || "-"}
                  {d.trackingRef ? ` · ${d.trackingRef}` : ""}
                </dd>
                {d.note && (
                  <>
                    <dt className="text-muted-foreground">Note to buyer</dt>
                    <dd className="col-span-2">{d.note}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">Entered</dt>
                <dd className="col-span-2">{when(d.arrangedAt)} by {who(arrangedEvent)}</dd>
                {d.updatedAt && d.updatedAt !== d.arrangedAt && (
                  <>
                    <dt className="text-muted-foreground">Last change</dt>
                    <dd className="col-span-2">{when(d.updatedAt)}{changes.length ? ` by ${who(changes[0])} (${changes.length} change${changes.length === 1 ? "" : "s"} on the timeline)` : ""}</dd>
                  </>
                )}
              </dl>
            )}
          </div>
        </>
      )}
      {mode === "delivery" && <p className="text-muted-foreground">{snap.deliveryAddressLine || "Zone delivery, set up by the seller."}</p>}
    </div>
  )
}
