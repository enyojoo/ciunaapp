# SellerPickupPoints

## Purpose
The seller's list of pickup points. Customers choose a point and a time slot at checkout; this screen shows every point with its hours and slot rules, lets the seller switch a point on or off, and opens the editor.

## Anatomy
- Back to Delivery and pickup, title "Pickup points", one line of help.
- One card per point: name, address, Active or Inactive badge, hours summary ("Mon–Fri 10:00–21:00 · Sat 11:00–18:00"), slot summary ("30 min slots · 2 per slot · 30 min prep · 3 days ahead"), Active switch with its word, and Edit.
- A point with no hours shows an amber note instead of the summaries: "No hours set. Customers see "Ask the seller" and cannot pick a time."
- Primary button Add pickup point (sticky bar on phones, page header on desktop).
- Desktop: a table with Point, Hours, Slots, Status and Edit columns.

## States
Three points (active, no hours set, inactive); empty (warning "Pickup is on for your products, but you have no active pickup point", empty card, Add pickup point); loading (skeleton rows, never over cached rows); Russian (longer text wraps, targets stay 48px).

## Rules
- One primary button: Add pickup point. Edit is secondary.
- The Active switch is a state, not a status colour; the badge uses the success or neutral pair with an icon and word.
- Inactive points stay in the list, quieter. Turning one off saves at once and says that open orders keep their slot.
- A point with no hours still works with the old text hours, so it is flagged, not hidden.
- Delete is not on this screen; it lives in PickupPointEditor and asks first.

## Upgrade
New. Replaces the single pickup address and free-text hours card in SellerFulfilment (`pickup_location`, `pickup_hours`). Backfill creates one point named "Pickup" per store that had an address, with an empty schedule.

## Code
`seller/app/(shell)/catalog/fulfillment/pickup-points/page.tsx`, `seller/components/fulfillment/pickup-point-card.tsx`
