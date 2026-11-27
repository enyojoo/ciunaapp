# OfficeOrders

## Purpose

Find any marketplace order, see what went wrong, and cancel or refund it if your role allows.

## Anatomy

- Tabs (All, Exceptions, Active, Completed, Cancelled and refunded), search, line and date filters, saved views.
- Table: order (with customer and age), seller (with line), Fulfilment (Pickup, Delivery request, Zone delivery), slot day and time, total, status with the exception flag under it. Filters add Fulfilment and Slot day; saved views add Pickups today and Delivery requests.
- Detail for pickup: slot and point, a Pickup code block (entered, or skipped with reason, who and when), timeline with Ready for pickup and Handed over.
- Detail for delivery request: buyer request (address, phone, window, note) and a Delivery arrangement block (carrier, cost, tracking link, expected time, who entered it, when, later changes).
- Detail: summary, exception banner with the automatic next step, timeline, actions, audit trail.
- Refund dialog: amount, reason, note.
- Exceptions view: type chips (All, Delivery not arranged, Not collected, Slot conflict, Other), queue table with waiting time, and a side panel with Open chat, Cancel and refund, Add internal note.

## States

- Preparing, Awaiting seller, Completed, Cancelled, Refunded, Failed.
- Exception flags: seller silent, payment mismatch (red, as built); Delivery not arranged after N hours, Not collected after slot, Slot conflict (amber).
- Pickup code: entered (success text), skipped with reason (warning banner).
- Delivery arrangement: arranged, changed (timeline shows the old and new value), not arranged yet (flag).
- Exceptions view: populated, loading skeleton, empty, error with retry.
- Role views: support cancels and messages; finance refunds.

## Rules

- A control the role may not use is hidden and the reason is stated beside the actions.
- Refund and cancel name the money and what happens next; a reason is required.
- Every action writes to the audit trail with who and when.
- Customers and sellers never see the provider; Office may.
- Not collected is amber, never red. No automatic cancel for Not collected, Delivery not arranged or Slot conflict; the nudge and the grace period are stated in the panel.
- Office reads the delivery arrangement and the pickup code state. The code itself is never shown in Office. Only the seller edits carrier, cost and time.
- Delivery cost is shown as paid by the buyer to the carrier and is not part of the order total.
- Cancel and refund names the money and what happens next and uses the existing flow; Support does not see it and the reason is stated.
- Keyboard: Up and Down move, Enter opens, C opens the chat, N adds a note, Cmd Enter saves.

## Upgrade

Built: an inbound queue of orders and expert bookings with service-line badges. New: full order list with exceptions, timeline, role-based cancel and refund, refund dialog.

New from the pickup and delivery request plan (`docs/build-plan/pickup-and-delivery-request.md`, 4.3): Fulfilment and slot columns and filters, pickup code and delivery arrangement blocks, events `ready`, `handed_over`, `delivery_arranged`, `delivery_updated`, `not_collected` on the timeline, and the three-type Exceptions view. The threshold N is the nudge time already planned for the seller; its value is open. The refund policy for uncollected orders is an open owner question (D6), so the dialog says it is not confirmed.

## Code

office/app/orders, `api/app/api/admin/...` (read pickup points and delivery arrangement, list by mode and slot day)
