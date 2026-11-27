# MarketCheckout

## Purpose
Pay one store for one order. A merchant checkout, not Send's FX wizard. One checkout serves Food and Mart: same steps, same structure; only the store and the items differ. Experts keep their own booking steps.

## Anatomy
Header with two-segment progress (Details, Review).
- **Details**: Contact (name, phone), then "How you get it" using the `FulfilmentPicker` rows: Pickup, Delivery request, and Own delivery (zones) only when the store has active zones.
  - Pickup: the `PickupPointPicker` (list only when the store has more than one point, otherwise a fact card) and the `SlotPicker` inline. The sticky button names the chosen time: "Continue · Pickup today 13:00".
  - Delivery request: the `DeliveryRequestForm` fields: address, time window chips, note for the seller, "Cost is arranged with the seller", How it works (three steps). The phone is the Contact phone, asked once.
  - Own delivery: address fields, zone plate with fee and ETA.
- **Review**: order summary (lines, subtotal, then Pickup Free, or Delivery "Arranged with the seller" with no fee line, or the zone fee; total), a recap (pickup point and time, or address, window and note), one sticky primary button "Pay ₽X" stating the total. Pay opens the provider's payment frame (web: embedded widget; native: the provider SDK), then a result screen.

## States
Details: Food pickup, Mart pickup (single point), Russian pickup, Food delivery request, Mart delivery request, delivery request with address required (inline error), store with zones, minimum order (Own delivery only; Continue disabled), pickup point no longer available (destructive banner, Continue disabled), store closed (banner, options muted, Continue disabled), zone not served.
Review: Food pickup, Mart delivery request, own delivery with fee, slot taken while paying (banner "That time was just taken. Choose another." and a fresh slot list, Pay off until a time is chosen).
Payment: opening (spinner, "Opening secure payment…"); frame open (inline placeholder "Secure payment frame"); waiting ("Checking payment. Please don't pay again.", Pending badge, View order); paid (method name returned, e.g. "Bank card ····4242"); failed (error banner on Review, "Try again"); frame closed or cancelled (neutral banner, same order, Pay ready again).

## Rules
Food and Mart use one checkout; the fulfilment choices come from the store, not the line.
Delivery request never shows a price: the total is goods only and the carrier is paid directly. Pickup is Free. The minimum order applies to Own delivery only. A time is chosen inline in Details; the point and time are checked again at payment. No pay-method list: methods appear inside the provider's payment frame, which we neither draw nor recreate. Our copy does not name the provider. No FX rate or delivery-time chrome from Send. Total is in RUB. The payment frame is inline, not a separate sheet (see 80-decisions). One tap on Pay, then the button is busy; never allow a second payment while checking. Orange only on the chosen state and the one action.

## Upgrade
Built in `mobile/components/marketplace-checkout.tsx`: two real steps (Details, Review; bookings add Time), a Delivery or Pickup choice with zone fee, ETA and one free-text pickup location, inline payment frame, banners for zone not served, minimum order and store closed.
New (not built; needs the changes in `docs/build-plan/pickup-and-delivery-request.md` 4.1): the Delivery request row and form, the point list and inline slot grid for pickup (`pickupPoints[]`, `pickup-slots` API), the button naming the time, "Arranged with the seller" in the totals, slot-taken and point-unavailable errors (`SLOT_UNAVAILABLE`, `PICKUP_POINT_INACTIVE`), Own delivery shown only for stores with zones. Payment states are unchanged.

## Code
`mobile/components/marketplace-checkout.tsx`, `mobile/app/(app)/hub/[slug]/checkout/*`; new: `pickup-point-picker.tsx`, `delivery-request-form.tsx`
