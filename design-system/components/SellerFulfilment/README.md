# SellerFulfilment

## Purpose
Tell Ciuna where customers collect orders and where you deliver. Pickup details unlock Pickup products; an active delivery zone unlocks Delivery products.

## Anatomy
- Back to catalog, title "Delivery and pickup" and a one-paragraph intro.
- Missing-setup banners (pickup address, delivery zone) when something is not set.
- Pickup card: pickup address, opening hours (with an example), notes for customers.
- Delivery zones: one row per zone with city, district, delivery fee, currency, an Active switch and Remove; Add zone below.
- "What this unlocks": Pickup address, an active delivery zone, and digital products (need neither).
- Sticky save bar: unsaved-changes message, Save changes (disabled until something changes).
- New layout: Pickup points section (a card per point with hours summary, slot summary, Active switch and Edit, plus Add pickup point; see SellerPickupPoints), Delivery requests toggle with the "How to send an order" link (opens SellerCarrierGuide), and "Own delivery (advanced)" collapsed, holding the zone rows described below.
- Missing-setup banners: pickup mode with no pickup points; delivery requests on with no phone number on the profile.

## States
Saved; unsaved changes; duplicate zone (error under the row: "Each city and district can be listed only once."); empty (banners and "No delivery zones yet."); inactive zone; saving; error banner from the server.
New layout: all set; no points and no phone number (two amber banners); Own delivery (advanced) open with unsaved changes; Russian. The earlier single-address frames stay below for reference.

## Rules
- Each city and district pair appears once. Fee is 0 or more. Currency defaults to the store currency.
- Inactive zones are kept but customers cannot order there.
- Never lose work: unsaved changes warn on leave.
- Pickup points and Delivery requests are the default ways to receive orders; zone delivery stays for stores that already use it and is collapsed.
- The buyer pays the carrier directly; the Delivery requests card says so in plain words.
- Turning Delivery requests on needs a phone number on the profile.

## Upgrade
Built in `seller/app/(shell)/catalog/fulfillment/page.tsx` (fields, validation, save bar). New in this design: the single-row zone layout on desktop (built stacks each zone in a bordered 2 by 2 card), the "What this unlocks" panel, and the missing-setup banners on this page (today they appear only in the product editor).
New vs built: the Pickup address, hours and notes card is replaced by Pickup points (data model `vendor_pickup_points`); Delivery requests toggle and guide link; zones move under Own delivery (advanced); two new missing-setup banners. The built page still shows the single-address card.

## Code
`seller/app/(shell)/catalog/fulfillment/page.tsx`
