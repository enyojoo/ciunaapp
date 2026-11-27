# PickupPointEditor

## Purpose
Create or edit one pickup point: where it is, when it is open and how time slots are cut. A live line shows the customer exactly what they will be offered.

## Anatomy
- Sheet on phones (tall, 93% height, grabber, close button, sticky Save), side panel of 470px on desktop beside the list.
- Name (required), Address (required), Note for customers (optional).
- Weekly hours: a card with a row per day, ranges as two time inputs and a trash button, Add hours, Copy to other days. This is the AvailabilityEditor look; closed days say "Closed".
- Slot length (15, 30 or 60 min as three options), Prep time, Days ahead (1 to 14), Orders per slot.
- Preview line: "Customers will see: Today 12:30, 13:00, 13:30 and 9 more", with the time zone and prep time under it.
- Active switch with its hint, Delete pickup point (quiet destructive link), Save pickup point.

## States
Edit with values; new with errors (name, address, overlapping and incomplete ranges, capacity 0) and Save disabled with "Fix 4 things to save"; preview empty ("No times to show") when no hours; saving; saved toast "Pickup point saved"; Deactivate confirm (open orders exist); Delete confirm (no open orders); Delete blocked with Deactivate instead; Russian.

## Rules
- Times are 24-hour in the store's time zone. Ranges on a day may not overlap. Errors sit under the offending field in destructive text with an icon.
- Slot length is 15, 30 or 60. Prep time is 0 or more. Days ahead is 1 to 14. Capacity is 1 or more.
- Save is disabled while any error exists and the bar says how many things to fix.
- Confirmations ask a direct question ("Delete Arbat 7?") and buttons name the action. A point with open orders cannot be deleted; offer Deactivate.
- The preview line recalculates as the seller types and uses the customer's wording.
- Never lose work: closing with changes asks "Discard changes?".

## Upgrade
New. Weekly hours reuse the row pattern of `AvailabilityEditor`; the same `schedule` shape as the store `opening_hours`.

## Code
`seller/components/fulfillment/pickup-point-editor.tsx`
