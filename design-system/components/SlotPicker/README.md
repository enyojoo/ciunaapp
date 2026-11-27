# SlotPicker

## Purpose
Lets a customer choose a date and a start time, in their own time zone: for an expert booking, or for a pickup slot at a store's pickup point.

## Anatomy
Title and service line, horizontal date strip, selected date label, 3-column grid of time slots, time zone line, and a primary button that states the chosen time and price.

## States
Slot selected (orange day and slot, button names the time), nothing chosen (button disabled), unavailable slot (muted, struck through), unavailable day (muted), empty day (message pointing to the next open day), expert in another time zone.
New, pickup variant: slots at capacity are struck through, muted and labelled **Full**; the point's zone line differs from the customer's zone ("Times shown in your time zone (MSK) · Pickup point in Samara (SAMT, 1 hour ahead)"); empty day (closed) names the next open day with a one-tap button; every slot full today points to tomorrow; Russian variant. The button names the chosen time and price: "Pay ₽1,240 · Pickup today 13:00".

## Rules
Times are shown in the customer's zone with the expert's zone beside it: "Times shown in your time zone (MSK) · Expert in Lagos (WAT)". Tap targets are 48px or taller. The selection is the only orange on the screen besides the primary button. Customer font.
Pickup: slot times are in the point's zone; the customer's zone is stated beside it only when they differ, with the converted time. Full slots stay visible (strike-through plus the word Full, never colour alone). The slot grid, date strip and 48px targets are shared with the expert variant. Slot length, lead time and capacity come from the point, not from the picker.

## Upgrade
Built as `mobile/components/slot-picker.tsx`: date strip, three-column 48px time grid, skeleton chips, empty message, the customer's time zone with the expert's zone beside it, and a button that names the chosen time. Unavailable slots are struck through.

New (build plan 4.1): the pickup variant. Input comes from `GET /api/hub/vendors/[slug]/pickup-slots?pointId=&from=&days=` with `available` and `reason` (full, past cut-off, closed); the picker is generalised from `ExpertSlot` to a neutral slot type. Full labels, the point zone line, the next-open-day empty state and the pay-with-time button are not built.

## Code
`mobile/components/expert-catalog.tsx`
