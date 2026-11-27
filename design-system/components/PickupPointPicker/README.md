# PickupPointPicker

## Purpose
Lets the customer choose where to collect a Food or Mart order when the store has pickup points, and shows the hours and an Open in Maps link, before the time slot step.

## Anatomy
- Collapsed "How you get it" row on top (Pickup, price, time, Change).
- Heading "Pickup point".
- Point rows (only when the store has more than one): radio, name, address, hours line with clock ("Open today until 21:00"), optional seller note ("Ask for Tolu at the counter"). Minimum 64px high.
- Under the chosen point: **Open in Maps**, a plain link built from the address text (48px tap target, orange link text, external-link icon).
- Single point: the same card without a radio and without a list.
- Below the picker, a dashed hint that the time step comes next, then the sticky Continue button.

## States
- Several points: one chosen (tinted, orange border, filled radio), others plain, a closed point muted with "Closed now · opens tomorrow 10:00" but still selectable for a later slot.
- One point: fact card, no choice.
- Legacy store, text hours only: hours as text ("Mon to Sat 10:00–21:00. Ask the seller for Sunday."), no time step; the line says to collect during opening hours or message the seller first.
- Point no longer available (seller switched it off, `PICKUP_POINT_INACTIVE`): destructive banner naming the point and the way out, Continue disabled until another point is chosen.
- Russian: same layout, text wraps.

## Rules
- Show the list only when there is more than one active point. One point is shown as a card.
- Hours are in the point's own time zone; when it differs from the customer's, the SlotPicker states both zones.
- Open in Maps is a plain link. No map, no pin, no Maps SDK.
- Chosen = tint, orange border and filled radio, never colour alone. Orange is not used for the closed state; closed is neutral.
- Never name a payment provider. Customer font (system), sentence case, no emoji.

## Upgrade
New. Today `mobile/components/marketplace-checkout.tsx` shows one free-text pickup location and hours (`pickupLocation`, `pickupHours`). New per `docs/build-plan/pickup-and-delivery-request.md` section 4.1: a `pickupPoints[]` list from the quote (id, name, address, note, hours text, `slotsRequired`), the selected `pickupPointId`, and the Open in Maps link. A point with an empty schedule is the legacy variant and skips the SlotPicker step.

## Code
`mobile/components/pickup-point-picker.tsx`
