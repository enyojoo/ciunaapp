# OrderTimeline

## Purpose
The customer's and seller's shared view of where an order or booking stands.

## Anatomy
Header with order reference and current status badge; vertical list of stages, each with a dot (done, now, upcoming, neutral), name, time, and actor or note; optional meeting link or pickup code in the current stage.

## States
delivery in progress, pickup ready, cancelled (with refund), refunded after delivery, booking with meeting link, long Russian text.
New: the pickup step set (ready for pickup, collected, not collected), the delivery request step set (waiting, arranged with a Track delivery link, delivered, cancelled with a refund), and Russian versions of both.

## Rules
Stage names match StatusBadge words exactly. Done = success dot with check; current = primary ring; upcoming = empty dot, muted; Cancelled and Refunded = neutral dot. Every stage shows a time and who acted. Bookings show the viewer's time zone. No payment provider names.
Step sets by mode. Pickup: Order placed, Paid, Accepted, Preparing, Ready for pickup, Collected. Delivery request: Order placed, Paid, Accepted, Delivery arranged, Delivered. "Ready for pickup" and "Not collected" are labels, not new colours: Ready for pickup is a success step, Not collected is an amber note on the Collected step (never red, never a new stage). Cancelled and Refunded stay neutral in both sets. Delivery arranged shows carrier, expected time and the Track delivery link; the cost line says it is paid to the carrier.

## Upgrade
Built in `mobile/components/order-timeline.tsx` from the real order states (placed, paid, accepted, in progress, fulfilled), with cancelled and refund stops. Preparing and Ready show as one stage until the API returns stage times.
New (build plan 4.1): the two step sets for pickup and delivery request. Needs per-step times from `marketplace_events` (`ready`, `handed_over`, `delivery_arranged`, `not_collected`) so Preparing and Ready stop collapsing into In progress.

## Code
`web/components/transaction-timeline.tsx`
