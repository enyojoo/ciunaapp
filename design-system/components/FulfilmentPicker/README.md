# FulfilmentPicker

## Purpose
Lets the customer choose how an order reaches them (pickup, delivery request, zone delivery or digital) with the fee and timing visible up front.

## Anatomy
Heading, option rows (radio, icon, name, ETA or detail, fee), and a detail card under the chosen option: delivery address with Change address, or pickup location and opening hours, or a digital access note.
For Food and Mart the rows are Pickup and Delivery request, plus Own delivery (zones) only when the store has active zones. Under a chosen Delivery request: a note that the seller arranges a carrier and the buyer pays the carrier directly.

## States
Delivery chosen, pickup chosen, digital, an option unavailable (muted with the reason). Chosen = tinted card with orange border and filled radio.
New: Delivery request chosen ("Cost arranged with the seller"); a store with zones (three rows); unavailable options, each with its reason: pickup with no points yet, pickup with no times left today (next open day named), delivery requests switched off, store paused; Russian variant.

## Rules
Only offered modes are listed. The fee is on the row ("Free" for zero). Rows are at least 64px high. The delivery zone and address are confirmed before payment. Customer font.
Delivery request never shows a price; its detail is "Cost arranged with the seller". Pickup shows "Free · today from 12:30" when slots exist. Zone delivery appears only for stores that already use zones. An unavailable row is muted, not selectable, and says why in one line.

## Upgrade
Built: pickup, delivery (zone with fee and ETA) and digital rows in `mobile/components/marketplace-checkout.tsx`, with the pickup location and hours line.

New (build plan `docs/build-plan/pickup-and-delivery-request.md`, 4.1): the Delivery request row (`delivery_request` mode) and its next-step note; zone delivery becomes the old option shown only for stores with zones; the unavailable-option states with reasons; pickup row price and time come from pickup slots.

## Code
`mobile/components/marketplace-checkout.tsx`
