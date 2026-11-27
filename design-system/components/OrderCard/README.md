# OrderCard

## Purpose
A seller's order or booking in a list (phone) or a board column (desktop). It answers "what is it, how much, how long do I have, what do I tap".

## Anatomy
Order number (opens the detail), customer and age, status badge, items summary, fulfilment chip, due timer, total (`Amount`, large), and one primary action. Bookings replace the items line with the service, the slot in the seller's time zone and the customer's.

## States
- New: amber badge, due timer running, **Accept order** (Accept booking for bookings).
- New, under 5 minutes: timer turns warning; over time: destructive text "Overdue by 6 min".
- Accepted: green badge, **Start preparing**.
- Preparing and Ready: no button on the card, "View order" link (marking fulfilled needs a note, so it is in the detail).
- Completed, Rejected, Cancelled: muted card on paper, no timer, no button; a rejected card shows the reason.
- Variants by fulfilment: delivery, pickup, digital, online booking, in-person booking.
- Desktop board: columns New, Accepted, Preparing, Ready with counts; compact card (12px padding, small button).
- Pickup variant: slot line ("Today 13:00 to 13:30 · Tverskaya 12"). New shows the accept timer. Accepted shows a DueTimer to the slot start with **Start preparing**; Preparing shows **Ready for pickup**; Ready for pickup shows **Hand over** with the timer turning amber inside 15 minutes and "Slot started 5 min ago"; **Not collected** is an amber label with "View order" (Complete or Cancel live in the detail); Completed is muted.
- Delivery-request variant: chip "Delivery request", buyer address and window on New; Accepted shows an amber "Arrange delivery" hint and the button **Arrange delivery**; once arranged the card shows the carrier and time with **Mark delivered**; Completed is muted.
- Desktop board mixes both: Ready holds Ready for pickup and Not collected cards.

## Rules
One next action per card. Reject lives in the detail. The timer shows only for live orders. Buttons name the action, never "OK". The card never shows card-brand or provider names.
- Exception to "no button on Preparing and Ready": pickup cards carry Ready for pickup and Hand over, since neither needs a note. Delivery-request cards carry Arrange delivery and Mark delivered.
- One timer per card: the accept timer while New, the slot timer afterwards. Not collected is amber, never red.

## Upgrade
Built today: new, accepted, preparing, completed with accept and start. New: warning state under 5 minutes, booking slot lines, rejected reason on the card, the desktop board column layout.
New vs built: pickup slot line and slot timers, Ready for pickup, Hand over, Not collected, delivery-request cards with the Arrange delivery hint, Mark delivered, and the mixed desktop board.

## Code
`seller/components/orders/order-card.tsx`
