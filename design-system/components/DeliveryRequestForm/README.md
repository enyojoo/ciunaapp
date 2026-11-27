# DeliveryRequestForm

## Purpose
Collects what a seller needs to arrange delivery with a carrier: address, phone, a time window and a note. The cost is agreed afterwards and paid to the carrier.

## Anatomy
- Heading "Delivery request".
- Address field (street, house, apartment), Phone field (prefilled from the profile).
- When: a 2 × 2 radio group of chips, 48px high, with the hours underneath: Any time, Morning, Afternoon, Evening.
- Note for the seller (optional, up to 200 characters, counter appears when long).
- Cost line on a neutral plate: **Cost is arranged with the seller**, "Ciuna charges the price of the goods only. You pay the carrier directly."
- How it works, three numbered steps: the seller accepts; they book a carrier and add the details here; you pay the carrier directly and can chat anytime.
- Sticky "Continue to review".

## States
Empty (phone prefilled, Any time selected), filled, validation errors (address empty, phone too short: "Enter a street, house and apartment", "Enter a 10-digit phone number"), long address and long note, Russian.

## Rules
- Errors show on Continue, under the field, and say what to fix. The window always has a value, so it never errors.
- The chosen window chip is the only orange besides the button.
- State the cost rule before the buyer pays, in this form and again on the order. Never show a delivery price here; the seller records it later.
- Window hours are labels only in the form; the seller sees the window name and the buyer's note.
- No provider names. Carrier names (Yandex Go, Boxberry) appear only after the seller arranges delivery.
- Inputs are 48px high; labels above fields; sentence case.

## Upgrade
New. Today delivery asks for street, apartment, entrance and city and resolves a zone with a fee (`marketplace-checkout.tsx`). New per the build plan section 4.1: `delivery_request` fulfilment mode, `deliveryWindow` (`any | morning | afternoon | evening`) and `deliveryNote` in the order snapshot, no zone and no fee at checkout. Zone delivery stays for stores that already use it.

## Code
`mobile/components/delivery-request-form.tsx`
