# PickupCodeCard

## Purpose
Shows the buyer where and when to collect an order and the 4-digit code the seller asks for at hand-over.

## Anatomy
- Card title "Pickup".
- Store and point name with address, slot line (date and time range in the point's zone), Open in Maps link.
- The code: four boxes, 44px bold tabular figures, 60 × 76px each, centred. Readable aloud: the group carries an aria-label ("Pickup code 4 8 2 7").
- Caption: **Show this code to the seller** plus one muted line.
- Optional note under the code (not collected).
- On the order screen the card sits under the status header (badge, one sentence, time) and above the OrderTimeline.

## States
- Ready for pickup: success badge "Ready for pickup", code in ink on paper boxes.
- Preparing: warning badge; the code is already visible (issued at checkout) with "You do not need it until the order is ready".
- Collected: success badge "Collected", code boxes grey, caption says the code is no longer needed, no Message seller bar.
- Not collected: amber badge "Not collected", an amber box "Still waiting for you" and Message seller; the code stays visible.
- Russian: "Готов к выдаче", "Покажите этот код продавцу", "Открыть на карте".

## Rules
- "Ready for pickup" and "Not collected" are labels on existing colours (success and warning), not new colours. Not collected is amber, never red.
- The code is shown only to the buyer, never in a push, an email subject or a lock screen.
- Only the code and the slot are large; orange appears only on the one action (Message seller).
- Maps is a plain link. Times use 24-hour format in the point's zone, with the customer's zone added when different.
- No provider names, no emoji, no exclamation marks.

## Upgrade
New. Today the order shows a pickup address and hours (`MarketplaceOrderView`). New per the build plan section 4.1: `pickup_code`, `pickup_point_id`, `pickup_slot_start/end` on the order, returned to the buyer only; hand-over and the ready event drive the states.

## Code
`mobile/components/pickup-code-card.tsx`
