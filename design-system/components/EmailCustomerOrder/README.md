# EmailCustomerOrder

## Purpose
The emails a customer gets as an order or booking moves, so they never have to open the app to learn what happened.

## Anatomy
EmailLayout frame. Title names the state, one sentence says what happens next (and when), an optional label/value block for money or session details, one button, footer. Money in breakdown format; times with the zone name.

## States
Order received (awaiting payment, button "Pay ₽1,250"), payment received, order accepted, order ready, completed ("Rate your order"), cancelled (refund note with timing, no provider name), booking confirmed (customer's time and the expert's, "Join meeting").
New: pickup booked (point, address with Open in Maps link, time, large 4-digit code block, "Show this code to the seller"); ready for pickup (same block); delivery arranged (carrier, expected time, cost paid to the courier, note, button Track delivery); Russian ready-for-pickup email.

## Rules
- One button per email. The pay button carries the amount.
- Bookings always show the customer's time zone first, the expert's second.
- A cancellation says whether money is coming back, how much and by when.
- "Rate your order" appears only on completed orders, never on cancelled.
- No provider names, no emoji, no exclamation marks.
- Pickup emails carry the code in its own block and the time in the point's zone; Open in Maps is a plain text link, the button stays one (View order).
- A delivery-arranged email says the buyer pays the carrier and that Ciuna charged the goods only. The button is Track delivery only when a link exists, otherwise View order.
- Carrier names are allowed; payment providers never are.

## Upgrade
New. Today customers get app and push updates only; `api/lib/email-templates.ts` has remittance (send) emails and hub order emails (pending, processing, completed) on the older frame, not the marketplace states. Needs six-language copy next to the seller alert strings.
New (build plan 4.1): the pickup and delivery request emails above, driven by the `ready` and `delivery_arranged` events, with six-language copy.

## Code
`api/lib/email-templates.ts` (to be extended)
