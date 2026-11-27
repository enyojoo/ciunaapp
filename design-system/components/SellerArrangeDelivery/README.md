# SellerArrangeDelivery

## Purpose
For a delivery-request order, the seller arranges a carrier outside Ciuna and records it here. The buyer pays the carrier directly; Ciuna charges the goods only. Sending posts a system message in the order chat and one push.

## Anatomy
- Buyer's request card: address, tap-to-call phone, time window, note.
- Arrange delivery card: Carrier chips (Yandex Go, Boxberry, Courier of mine, Other; Other asks for a carrier name), Delivery cost (optional) with currency, Expected time (free text), Tracking link (optional), Note to buyer (optional), the collapsed carrier guide (SellerCarrierGuide), Send to buyer.
- Arranged state: "Sent to buyer at 2:14 PM", a "What the buyer sees" panel (carrier, expected time, cost line, note, Track delivery), Edit details, and Mark delivered as the primary action.
- Edit mode: the same form prefilled, button Send update; the buyer gets an update message and a push.
- Mark delivered confirm: "Mark order CIU-1012 as delivered?".

## States
Empty form; carrier chosen with details; errors (no carrier, Other without a name, cost not a number, link not starting with https://); arranged; editing; Mark delivered confirm; Russian (Boxberry and arranged).

## Rules
- Only the carrier is required. Cost, link and note stay optional.
- Money: `₽300`. The cost line says "paid to the courier".
- Send to buyer is the one primary button before arranging; Mark delivered is the one after.
- Never collect or hold the delivery fee; no map, no courier position, no courier API.
- Carrier names are what the seller picks or types; no payment-provider names.

## Upgrade
New. Requires `marketplace_order_delivery` and the `arrange_delivery`, `update_delivery` order actions; `fulfill` is shown as "Mark delivered" for delivery-request orders.

## Code
`seller/components/orders/arrange-delivery.tsx`
