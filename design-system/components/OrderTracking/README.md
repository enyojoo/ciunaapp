# OrderTracking

## Purpose
The customer's single view of a marketplace order from placement to completion: where it is, what is in it, how it gets to them, who to talk to and what was charged.

## Anatomy
- Top bar with back, order number and "store · placed" line.
- Status header: one icon, one status badge (StatusBadge words), a plain sentence, and the next time that matters (estimated delivery, pickup hours).
- OrderTimeline: Order placed, Paid, Accepted by seller, Preparing, Ready (or Ready for pickup), Delivered or Completed. Done steps green with a check and time, the current step ringed in orange, upcoming steps muted.
- Items: photo, name, quantity, line price; breakdown (Items, Delivery, Total) with cents.
- Delivery card (address, courier note) or Pickup card (address, hours).
- Seller card: avatar, name, rating, **Message seller** with an unread dot. While the order is live the same button is also the sticky bottom bar.
- Payment card: status chip and method (never a provider name).
- After completion: "How was your order?" prompt with five empty stars and **Rate this order**, then the chat-open-until line.
- "Report a problem" link at the bottom of every order that has been paid.
- Pickup card (PickupCodeCard): point, address, slot, Open in Maps, the 4-digit code, "Show this code to the seller".
- Delivery request card: request summary (address, phone, window, note), the cost line, and after the seller arranges it the carrier, expected time, cost and a Track delivery link.

## States
Preparing (live, sticky Message seller), Completed (rate prompt, pickup variant), Cancelled before payment (red timeline stop, "Not charged"), Refunded after seller cancel (cancel reason, grey Refunded step with the timeframe and amount). Awaiting payment shows a warning banner with **Complete payment** above the timeline. Loading uses the Skeleton card layout; error shows "Couldn't load this order" with Retry.
New: Pickup ready (success badge Ready for pickup, code card); Pickup not collected (amber, muted line, Message seller); Delivery request waiting for the seller (Awaiting badge, warning box); Delivery arranged (carrier, expected time, cost, Track delivery link); arranged without a link or cost ("Ask the seller"); Delivery request delivered (Completed, rate prompt, Contact support); Russian pickup and delivery request.

## Rules
- Status words match StatusBadge: Completed is green, Preparing amber, Cancelled and Refunded neutral. A cancelled step uses red only on the dot, never on the whole card.
- Times are in the viewer's zone with the zone on estimates ("2:10 to 2:40 PM MSK").
- Breakdown shows cents and true minus on refunds.
- Rate prompt shows once, disappears after a review exists (the card then shows the customer's own review with Edit for 48 hours).
- Report a problem is a quiet link, not a red button.
- Never name a payment provider.
- "Ready for pickup" and "Not collected" are labels on existing colours (success, warning), not new colours. Not collected is amber, never red, and does not cancel anything.
- The pickup code is shown only to the buyer. Pickup slot times use 24-hour format; a seller's delivery estimate is shown as the seller typed it with the zone ("2:10 to 2:40 PM MSK").
- The delivery request card always carries the cost line: "Cost is arranged with the seller and paid to the carrier. Ciuna charged the goods only."
- Track delivery is a plain external link, shown only when the seller added one. No map, no live courier.

## Upgrade
Built: the order view (`mobile/components/marketplace-checkout.tsx`, `MarketplaceOrderView`) shows items and breakdown, a stage timeline (`mobile/components/order-timeline.tsx`: Order placed, Paid, Accepted, In progress, Fulfilled; cancelled stops the timeline; refund pending and refunded add a final step), Message seller with the seller card, and the rate prompt. Stage times show only for the order placed time: the API has no per-stage timestamps yet, so Preparing and Ready both show as In progress.

Still to do: the status header (icon, badge, next time), a delivery or pickup card, the seller rating, the support link keeps the text Contact support (owner decision, 2026-10-17), not Report a problem, and the cancelled and refunded reason text.
New (build plan 4.1): pickup card with code and Open in Maps, pickup and delivery-request timeline step sets (see OrderTimeline), the delivery request states, the not-collected line, and the new `ready`, `handed_over`, `delivery_arranged`, `not_collected` events behind them. Order detail returns pickup point, slot, code (buyer only) and the delivery arrangement.

## Code
`mobile/app/orders/[id].tsx`, `web/components/hub/marketplace-order.tsx`

## As built (2026-10-19)
Status header, place card, per-step times from the order events, the desktop chat panel beside the order, payment banners (Complete your payment, Checking your payment), the session card with the meeting link for bookings, and Contact support opening a pre-filled request are built. The raw event list was removed.
