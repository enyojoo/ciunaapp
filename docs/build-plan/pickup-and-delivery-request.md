# Build plan: pickup points with time slots, and delivery requests (MVP logistics)

Team decision (MVP): no courier API, no Yandex Maps. Food and Mart launch with two ways to receive an order:

1. **Pickup**: the seller sets pickup points and time slots; the buyer picks a point and a slot at checkout.
2. **Delivery request**: the buyer gives an address and phone; the seller arranges delivery with a carrier (Yandex Go, Boxberry, own courier) and records it in the order; both talk in the order chat.

Sizes: S = under a day, M = a few days incl. tests, L = a week or more or crosses API, DB and another surface.
"Verified" means read in code on 2026-11-17. "To verify" means an assumption the first task of that phase must confirm.

## 0. What the code already gives us (verified)

- `hub_vendors` has one free-text `pickup_location`, one free-text `pickup_hours`, `fulfillment_notes`, a weekly `opening_hours` schedule (validated by `api/lib/merchant/hours.ts`, per store time zone from `merchant.time_zone`), `min_order_amount`, `is_paused`. Seller edits them in `seller/app/(shell)/catalog/fulfillment/page.tsx` through `api/app/api/merchant/fulfillment/route.ts`.
- Placing an order in pickup mode asserts `PICKUP_UNAVAILABLE` when location or hours are missing (`api/lib/marketplace/service.ts` ~294), and copies the text into the order snapshot (`pickupLocation`, `pickupHours`). The snapshot already carries `slotStart`, `slotEnd`, `timezone` for expert bookings.
- `marketplace_orders.fulfillment_mode` already allows `delivery | pickup | digital | ...`; zone-based delivery (city, district, fee, ETA in `marketplace_zones`) and a delivery address on the order exist.
- Order lifecycle is one SQL function, `marketplace_transition` (`supabase/migrations/20260925090000_marketplace_lifecycle.sql`). Seller actions today: `accept`, `reject`, `start`, `fulfill` (`api/lib/merchant/orders.ts`). Events go to `marketplace_events`; customer push is driven by `ORDER_PUSH_KINDS` in `api/lib/push-events.ts` (paid, accept, start, fulfill, cancel, refund).
- Expert booking already has the slot machinery to learn from: `expert_service_slots`, `marketplace_reservations` with `held`/`consumed` and `expires_at`, `booking_lead_minutes`, `mobile/components/slot-picker.tsx` (typed to `ExpertSlot`), booking reminders in `push-events.ts`.
- Customer checkout already has a "How you get it" picker with pickup and delivery details (`mobile/components/marketplace-checkout.tsx`, design card `FulfilmentPicker`) and a minimum-order rule for delivery only.
- Design system: cards live in `design-system/components/<Name>/` (`README.md` with Purpose, Anatomy, States, Rules, Upgrade, Code, plus `preview.html`), checked by `npm run design:cards` and `design:check`; relevant existing cards are `FulfilmentPicker`, `SlotPicker`, `SellerFulfilment`, `OrderTracking`, `OrderTimeline`, `OrderCard`, `SellerOrderDetail`, `OfficeOrders`, `OfficeMarketplace`.
- `DESIGN.md` says no map or live courier this pass, which matches the decision; `guides/80-decisions.md` line 32 records zone delivery as the current model.

## 1. Product decisions to confirm (recommendation first)

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | What happens to zone delivery (`marketplace_zones`) | Keep working, unchanged, for stores that already use it. In Seller it moves under "Own delivery (advanced)", collapsed. The default new option is **Delivery request**. No new zone features. |
| D2 | Who pays the delivery | The buyer pays the carrier directly. Ciuna charges goods only and shows "Delivery cost is arranged with the seller" at checkout. The seller may record the fee for the buyer to see. No second payment flow in MVP. |
| D3 | How slots work | Computed on demand from each point's weekly hours, slot length, prep time, days ahead and capacity per slot. No pre-generated slot rows. Capacity is enforced inside the SQL place-order function so two buyers cannot take the last place. |
| D4 | "Ready for pickup" | An order event (`ready`) plus a push, not a new fulfilment state. Avoids changing the state check and transition function. |
| D5 | Handover | 4-digit code shown to the buyer; the seller enters it on "Hand over" (completes the order). Seller can skip with a reason (stored in the event). |
| D6 | No-show | After slot end plus a grace period the seller sees "Not collected" with Complete or Cancel. No auto-cancel. Refund on cancel follows the existing cancel flow; the policy needs an owner answer. |
| D7 | Delivery-request completion | Seller marks "Delivered". The buyer can open Contact support from the order. Payout rules are unchanged; confirm with the owner when the seller is paid on delivery requests. |
| D8 | Maps | "Open in Maps" is a plain link built from the address text. No Maps API, key or licence. |
| D9 | Seller guidance copy | A short in-app guide per carrier (Yandex Go, Boxberry, own). The owner supplies or approves the Russian text; other languages follow. |
| D10 | Out of scope | Courier API, geocoding, custom map, courier tracking inside Ciuna, delivery fee collection, mixed carts. |

Metrics that tell us when to revisit the Yandex courier plan (docs from this chat): share of orders that are delivery requests, checkout drop at the delivery step, delivery-related support requests, time from paid to "arranged". These are Office analytics items (section 5).

## 2. Data model (new migration, after `20261025100000`)

- `vendor_pickup_points`: `id`, `vendor_id`, `name`, `address`, `note`, `schedule jsonb` (same shape as `opening_hours`), `slot_minutes` (15, 30 or 60; default 30), `prep_minutes` (default 30), `days_ahead` (default 3, max 14), `capacity` per slot (default 2), `active`, `sort`, timestamps. Unique on (`vendor_id`, `name`).
- Backfill: one point per vendor that has `pickup_location`, named "Pickup", address from `pickup_location`, schedule empty. A point with an empty schedule works as today (shows the free-text hours, no slot step), so no existing store breaks. Keep the old vendor columns for old app builds until after release.
- `marketplace_orders`: add `pickup_point_id`, `pickup_slot_start`, `pickup_slot_end`, `pickup_code`, indexed on (`pickup_point_id`, `pickup_slot_start`) for the capacity count. The snapshot still stores `pickupLocation`, `slotStart`, `slotEnd`, `timezone` for display and receipts.
- `fulfillment_mode` check: add `delivery_request` (to verify how products declare their modes: read `modes` in `service.ts` around lines 280 to 300 and the product check in the lifecycle migration before choosing the column).
- `marketplace_order_delivery`: `order_id` (pk), `carrier`, `fee_amount`, `fee_currency`, `tracking_url`, `tracking_ref`, `eta_text`, `note`, `arranged_at`, `arranged_by`. Seller-entered, one row per order.
- Buyer's request lives in the snapshot: `deliveryAddressLine` (exists), phone (exists), plus `deliveryWindow` (`any | morning | afternoon | evening`) and `deliveryNote`.
- Events (`marketplace_events`): `ready`, `handed_over`, `delivery_arranged`, `delivery_updated`, `not_collected`. Add `ready` and `delivery_arranged` to `ORDER_PUSH_KINDS` with `push.order.*` copy in all six languages.
- Slot capacity count: orders for the point and slot that are paid, or awaiting payment with an unexpired `payment_deadline`, and not cancelled. The check and the insert happen in the same SQL function under an advisory lock keyed on point and slot. Slot hold during payment follows the existing payment expiry (`20261019150000_payment_expiry.sql`).

## 3. API

Customer (under `api/app/api/hub/...`):
- Quote: returns `pickupPoints[]` (id, name, address, note, hours text, `slotsRequired`) and whether delivery request is offered; accepts `pickupPointId`, `pickupSlotStart`, `deliveryWindow`, `deliveryNote`.
- `GET /api/hub/vendors/[slug]/pickup-slots?pointId=&from=&days=`: slots in the point's zone with `available`, `reason` (full, past cut-off, closed).
- Place order: validates point, slot (lead, hours, capacity) in SQL; errors `SLOT_UNAVAILABLE`, `SLOT_FULL`, `PICKUP_POINT_INACTIVE`.
- Order detail: returns pickup point, slot, code (only to the buyer), delivery arrangement.

Seller (under `api/app/api/merchant/...`, permission `catalog` for setup and `orders` for actions):
- `GET/POST/PATCH/DELETE pickup-points` with audit entries (`pickup_point.*`).
- Orders: new actions `ready`, `handover` (code), `arrange_delivery` (carrier, fee, currency, tracking link, ETA text, note), `update_delivery`. `sellerActions` returns them by mode and state: pickup: accept, reject, start, ready, handover; delivery request: accept, reject, arrange_delivery, then fulfill ("Delivered").
- Slot and pickup fields added to the list payload (card needs them).
- Home aggregate (see `docs/build-plan/seller.md`): "Arrange delivery" and "Pickups today" rows.

Office (`api/app/api/admin/...`): read pickup points and delivery arrangement on orders, edit points per merchant (same override pattern as zones), list orders by mode and slot day, analytics counts for the metrics above.

Crons (existing pattern): pickup reminder 1 hour before the slot (clone of booking reminders); "delivery not arranged" nudge to the seller after N hours using `attention_due_at`.

## 4. Screens and flows

### 4.1 Customer app (Expo; `mobile/`)

**One checkout for Food and Mart.** `mobile/components/marketplace-checkout.tsx` is a single component, and it stays that way: the fulfilment choices (Pickup, Delivery request, Own delivery) come from the store, not from the line. The `MarketCheckout` card is the composition card for this: it embeds the `FulfilmentPicker` rows, the `PickupPointPicker` and `SlotPicker` for pickup, and the `DeliveryRequestForm` fields for a delivery request, and shows Food and Mart with the same structure. Experts keep their own booking steps.

**Checkout, "How you get it"** (updates `FulfilmentPicker`): two rows, Pickup and Delivery request, plus the old zone delivery row only when the store has active zones.

```
How you get it
( ) Pickup          Free · today from 12:30
(•) Delivery request  Cost arranged with the seller

[ Delivery request ]
 Address     [ street, house, apartment      ]
 Phone       [ +7 ...                        ]
 When        ( Any time ) ( Morning ) ( Afternoon ) ( Evening )
 Note        [ gate code, landmarks          ]
 How it works
  1  The seller accepts your order
  2  They book a carrier and add the details here
  3  You pay the carrier directly. Chat with the seller anytime.
```

**Pickup** (new `PickupPointPicker` plus `SlotPicker` pickup variant):
```
Pickup point            (only shown when the store has more than one)
(•) Tverskaya 12   Open until 21:00     ( ) Arbat 7  Open until 20:00
Open in Maps >

Choose a time           Times shown in your time zone (MSK)
 [Today][Tomorrow][Thu 20]
 12:30  13:00  13:30
 14:00  14:30  15:00      full slots are struck through, with "Full"
[ Pay ₽1,240 · Pickup today 13:00 ]
```
States: no slots today (next open day shown), store closed (existing closed banner), slot filled while paying (error with a new list), point inactive, legacy store without a schedule (text hours, no slot step). Slot times show the point's zone beside the customer's zone when they differ.

**Order screen** (updates `OrderTracking`, `OrderTimeline`):
- Pickup: card with point, address, "Open in Maps", slot, **pickup code** (large, tabular figures), and a muted "Show this code to the seller". Timeline: Order placed, Paid, Accepted, Preparing, Ready for pickup, Collected. After the slot passes uncollected, a muted line and a Message seller button.
- Delivery request: card "Delivery" with states: *Waiting for the seller to arrange delivery* (amber), *Arranged: Yandex Go · about 2:10 to 2:40 PM · cost ₽300 paid to the courier* with a "Track delivery" link when a link exists, *Delivered*. Timeline: Order placed, Paid, Accepted, Delivery arranged, Delivered.
- Push: seller accepted, ready for pickup, delivery arranged, pickup reminder 1 hour before.
- Support link keeps the text Contact support (owner decision 2026-10-17).

### 4.2 Seller (`seller/`)

**Delivery and pickup settings** (updates `SellerFulfilment`, adds `SellerPickupPoints`):
```
Delivery and pickup
Pickup points                                   [ Add pickup point ]
 Tverskaya 12     Mon–Fri 10:00–21:00 · 30 min slots · 2 per slot   Active  Edit
 Arbat 7          No hours set (customers see "Ask the seller")      Active  Edit

Delivery requests          [ on ]
 Customers give an address; you arrange a carrier and add the details.
 [ How to send an order ]  (Yandex Go, Boxberry, own courier)

Own delivery (advanced)  >   zones, fees   (collapsed; unchanged)
```
Point editor is a sheet on phone and a side panel on desktop: name, address, note, weekly hours (reuse `AvailabilityEditor` day rows), slot length, prep time, days ahead, capacity, Active. Live preview line: "Customers will see: Today 12:30, 13:00, 13:30…". Missing-setup banners: pickup mode with no points; delivery requests on with no phone on the profile.

**Orders** (updates `OrderCard`, `DueTimer`, `SellerOrderDetail`):
- Pickup card shows slot and a DueTimer counting to the slot start (warning inside 15 minutes). Primary action by state: Accept, Start preparing, **Ready for pickup**, **Hand over** (sheet: enter the buyer's 4-digit code; wrong code error "Check the code with the buyer"; "Hand over without code" asks for a reason).
- Delivery-request detail has an **Arrange delivery** card: carrier chips (Yandex Go, Boxberry, Courier of mine, Other), cost (optional) with currency, expected time text, tracking link, note to buyer; "Send to buyer" posts a system message in the order chat and a push. Under it a collapsed "How to send with <carrier>" guide.
- After arranged: card shows what the buyer sees, Edit details, then **Mark delivered**.
- Messages: link to the order chat stays primary on both modes.
- Home "Needs you" gets Arrange delivery (paid delivery requests waiting) and Pickups today (count with the next slot).

### 4.3 Office (`office/`)
- **Orders list and detail** (updates `OfficeOrders`): Fulfilment column (Pickup, Delivery request, Zone delivery), slot day and time, delivery arrangement block (carrier, fee, link, who entered, when), pickup code state (entered, skipped with reason), event timeline including `ready` and `handed_over`.
- **Exceptions**: Delivery not arranged after N hours, Not collected after slot, Slot conflict. Each with Open chat, Cancel and refund (existing flow), Add internal note.
- **Merchant detail** (updates `OfficeMarketplace` area): pickup points table with edit (same override pattern as zones) and a toggle to turn delivery requests off for a merchant.
- **Analytics** (updates `OfficeAnalytics`): share of delivery requests vs pickup, time to arranged, uncollected rate, drop at the delivery step. These feed the Yandex go/no-go.
- **Hub settings**: the seller guide text per carrier and per language is editable here (stored as content so copy can change without a release).

## 5. Design system work (design first; every card needs README sections and `preview.html`)

New cards: `PickupPointPicker`, `PickupCodeCard`, `DeliveryRequestForm` (customer), `SellerPickupPoints`, `PickupPointEditor`, `SellerArrangeDelivery`, `HandoverSheet`, `SellerCarrierGuide`.
Updated cards: `FulfilmentPicker` (Delivery request row, unavailable states), `SlotPicker` (pickup variant, Full state, zone line), `SellerFulfilment`, `OrderTracking`, `OrderTimeline` (pickup and delivery-request step sets), `OrderCard`, `DueTimer`, `SellerOrderDetail`, `SellerHome` (two new rows), `OfficeOrders`, `OfficeMarketplace`, `OfficeAnalytics`, `PushAndInApp` (new push kinds), `EmailCustomerOrder` (pickup details and code).
Decisions log: add a dated entry to `guides/80-decisions.md` recording D1 to D10.
Status vocabulary: use existing words only (Awaiting for waiting for the seller, Preparing, Ready, Completed); "Ready for pickup" and "Not collected" are labels, not new colours. Not collected uses amber; never red.
Copy: all strings in en, ru, fr, es, zh, pt; run `npm run locales:check` and `npm run design:check` and `npm run design:cards`.
Tokens: no new tokens expected.

## 6. Phases

| Phase | Work | Size | Depends on |
| --- | --- | --- | --- |
| 0. Confirm | Owner answers D1, D2, D6, D7; verify the two "to verify" items; log decisions | S | none |
| 1. Design cards | New and updated cards with previews for all three apps, guide text drafted in Russian and English | M | 0 |
| 2. Data and API | Migration with backfill and capacity check, pickup point CRUD, slots endpoint, quote and place-order changes, order actions, events and push kinds, reminders, mocks (seller mock too) | L | 0 |
| 3. Seller | Pickup points UI, delivery requests toggle and guide, order actions, Arrange delivery, Home rows | M | 1, 2 |
| 4. Customer | Picker changes, pickup point and slot step, delivery request form, order screen states, push | M | 1, 2 |
| 5. Office | Orders columns and detail, exceptions, merchant pickup points, analytics, guide content editing | M | 2 |
| 6. QA and release | Tests below, locale parity, a11y, release gate, feature flag on for a pilot of stores | M | 3 to 5 |

Phases 3, 4 and 5 can run in parallel once 1 and 2 are done. Do not start two writers on the same files.

## 7. Tests

- Unit: slot generation (hours, lead time, cut-off, days ahead, closed days, slot length, per-zone time), capacity counting, order action availability by mode and state, code check.
- Race: two buyers on the last place of a slot (one wins, the other gets `SLOT_FULL`); payment expiry releases the slot.
- API: quote and place-order validation, seller permission checks, audit entries.
- Seller mock: PATCH and order actions for the new modes (a recent commit fixed the mock; keep it in step).
- UI: customer checkout in each mode and state, seller point editor, hand-over sheet, locale parity, accessibility check in CI.
- Manual: a pickup and a delivery-request order end to end on web and on a device, then a pilot with a few stores.

## 8. Risks

- Sellers skip arranging delivery: nudge push after N hours, Office exception, and the "Arrange delivery" row on Home.
- Off-platform money: the delivery fee is outside Ciuna by design (D2); the order terms and checkout line must say so plainly.
- Slot overbooking: handled in SQL under lock, tested by the race test.
- Time zones across Russia: always show the point's zone and the customer's zone together when they differ.
- Copy for carrier guides can go stale: keep it editable in Office.
- Product-level fulfilment modes might not map cleanly to the new store-level options; resolved by the verification task in phase 0.

## 9. Open questions for the owner

1. D1: keep zone delivery visible only for stores that already use it?
2. D2: confirm the buyer pays the carrier directly.
3. D6: refund policy when a buyer does not collect.
4. D7: when is the seller paid on a delivery request (on "Delivered", or as today)?
5. D9: who writes and approves the carrier guides in Russian?
6. Pilot: which city and which stores first?

## 10. Phase 2 status (data and API), 2026-11-17

Built and tested (`npm run test:marketplace`, `test:merchant`, `test:contract` in `api`; `tsc` clean in api, seller, mobile and office):

- Migration `supabase/migrations/20261117100000_pickup_and_delivery_requests.sql`: `vendor_pickup_points` (with a backfill of one point per store that had a pickup location, no schedule so it behaves as before), `hub_vendors.delivery_requests_enabled`, pickup columns on `marketplace_orders`, the `delivery_request` mode, `marketplace_order_delivery`, a new `marketplace_create_order` (point check, slot capacity under an advisory lock, a 4-digit code), and the functions `marketplace_pickup_ready`, `marketplace_handover`, `marketplace_arrange_delivery`. Tested on PGlite in `api/tests/marketplace/pickup-database.test.mjs`.
- Slot logic (`api/lib/marketplace/pickup-slots.ts`): weekly hours in the point's time zone, prep time plus a 15-minute payment buffer, capacity, full slots kept and marked. Tested including a zone with daylight saving.
- Quote and submit (`service.ts`): the cart's modes come from the products narrowed by what the store offers; the chosen point and slot go in the snapshot; delivery requests need an address; the buyer's window and note go in the order. The quote carries no availability, so the fresh-quote check at submit stays stable; capacity is enforced when the order is placed.
- Seller API: `GET/POST /api/merchant/pickup-points`, `PATCH/DELETE .../[id]` (a point that orders refer to is deactivated, not deleted); order actions `ready`, `handover`, `arrange_delivery`; the pickup code is never in the seller's view; `deliveryRequests` on the fulfilment route, which no longer wipes the old pickup columns when a client does not send them.
- Customer API: `GET /api/hub/vendors/[slug]/pickup-slots?service_line=&point=`; the vendor route returns `pickup_points`; the order returns `pickup_code`, slot and the delivery arrangement to the buyer and Office; store delivery info carries `delivery_requests` and `pickup_point_count`.
- Push: new customer-visible events `ready` and `delivery_arranged` in all six languages; the pickup code is not in any push text.

Decisions made while building (also in `design-system/guides/80-decisions.md`):

- **Product fulfilment modes.** A product's `fulfillment_mode` stays one value. `pickup` means pickup only; `delivery` means any physical way the store offers (pickup, delivery request, own zones), so the buyer chooses at checkout; `digital` stands alone. A cart can still not mix digital with physical products. Existing stores keep working: zones only gives zone delivery. A store that already had a pickup location now also offers pickup to its `delivery` products.
- **Minimum order** applies to zone delivery and to delivery requests, not to pickup.
- **Delivery requests are off** until the seller switches them on.
- **Handover** without a code needs a reason, which is stored in a hidden event; orders placed before codes existed need neither.

Not done in phase 2 (still to build):

- Office API: editing pickup points per merchant, the exceptions list, analytics for the logistics panel. Office can already read the new fields on an order.
- The seller mock (`PATCH` and order actions for the new modes).
- The customer app's store delivery line still says "Pickup only" for a store that has delivery requests; it needs `delivery_requests` and `pickup_point_count` (UI phases).
- Real concurrency: the race test runs on one connection, so it proves the check and insert are correct; protection against two truly parallel orders rests on the advisory lock and should be exercised on a real database before launch.
- Applying the migration to the real database is a separate step and has not been done.

### Phase 2 addendum: the two crons (built)

Both run inside the existing per-minute `/api/cron/order-notifications` job and are claimed in SQL so each order is handled once.

- **Pickup reminder:** `marketplace_claim_pickup_reminders` claims paid pickup orders (not cancelled or completed) whose slot starts within 75 minutes and sets `pickup_reminder_sent_at`. `sendPickupReminders` pushes "Pickup in about an hour" in the buyer's language, naming the slot time on the shop's clock and the pickup point. The code is not in the text.
- **Delivery nudge:** `marketplace_claim_delivery_nudges` finds paid delivery requests accepted at least 3 hours ago with no carrier recorded, sets `delivery_nudge_sent_at` and calls the existing `seller_notify` with a new alert kind `delivery_unarranged`. It goes by email and Telegram to owners, managers and staff, in all six languages, and respects each person's muted alerts. The 3 hours is `DELIVERY_NUDGE_AFTER_HOURS` in `push-events.ts`; the Office design card shows the same number as a placeholder, so change both together.
- **Safe before the migration:** either job returns zero if the database function does not exist yet.
- **Tests:** claim once, window edges, cancelled, unpaid and handed-over orders, nudge timing and de-duplication (`pickup-database.test.mjs`); the time label in `pickup-api.test.ts`.

Still not built: the seller mock for the new modes (best done with the seller screens, so it is tested by them). The seller alert settings screen does not list `delivery_unarranged` yet, so a seller cannot mute it from the UI.

### Phase 2 addendum: Office API (built)

- `GET /api/admin/marketplace/logistics?from=&to=`: the exception list and the logistics numbers. Exceptions come from `marketplace_logistics_exceptions`: `delivery_not_arranged` (accepted 3 or more hours ago, no carrier), `not_collected` (2 hours after the slot ended, not handed over), `slot_conflict` (more paid orders in a slot than the point's capacity, which happens when a seller lowers it). Stats come from `marketplace_logistics_stats`: orders by way of receiving, collected, not collected, delivery requests arranged and waiting, and the median minutes from payment to a carrier being recorded. "Checkout drop at the delivery step" is not tracked anywhere yet, so the Office panel cannot show it without new event tracking.
- `GET/POST /api/admin/merchants/[id]/pickup-points`, `PATCH/DELETE .../[pointId]`, `PATCH .../delivery-requests`: Office override, same fields as the seller. Writes need a reason (3+ characters) and are audited with the values before and after, so a change can be reverted. Delete only switches a point off.
- `GET /api/admin/marketplace/orders` now returns the pickup point and slot, and takes `mode=` and `slot_day=` filters.

## 11. Phases 3 to 5 status (seller, customer, Office screens), 2026-11-17

Built; typechecks (api, seller, mobile, office, shared), `test:marketplace` (61 tests), `test:merchant` (259), shared tests (31), contract tests, the locale check and the design checks all pass. The seller Playwright screens spec (21) and the store-mode language tests (50) passed; the Office smoke test passed on three pages in mock mode. **No screen has been looked at by eye**, and the customer app has not been run on a device or in the browser.

**Seller** (`seller/`): pickup points section on the Delivery and pickup page with an editor (hours, slot length, prep, days ahead, capacity, live preview line), delivery requests switch with the carrier guide (Russian is a draft for owner approval), own delivery collapsed; order cards and detail with the slot timer, Ready for pickup, Hand over (code or reason), the buyer's request, Arrange delivery and Mark delivered; two new Home rows (`arrangeDelivery`, `pickupsToday`, from `api/lib/merchant/home.ts`); the `delivery_unarranged` alert type (the API list in `api/app/api/merchant/notifications/route.ts` now includes it, so a seller can mute it); the design-review mock has a pickup order and a delivery-request order.

**Customer** (`mobile/`, `packages/shared`): one checkout for Food and Mart with the fulfilment rows, pickup point and slot pickers, the delivery request form; order screen with the pickup code, Open in Maps link, delivery arrangement and the new timeline steps; the store line no longer says "Pickup only" when delivery requests are on; about 95 new strings in six languages; shared logic with tests in `packages/shared/src/marketplace/fulfilment.ts`.

**Office** (`office/`): Fulfilment and slot columns with mode and slot-day filters on `/marketplace`, order detail with the arrangement block and pickup code state, an Exceptions tab, a Pickup and delivery card on merchant detail (override panel with a required reason, switch-off, delivery requests switch), and a Logistics tab on analytics.

Known gaps and deviations (decide or schedule):

- **Vendor slug (fixed):** the quote now carries `vendorSlug`, and the checkout uses it when no prop is given.
- **Slot taken while paying:** the buyer is sent back to Details with a fresh slot list, because Review starts payment as soon as it opens.
- **Not collected (fixed):** one rule everywhere: an accepted or in-progress pickup whose slot ended more than 120 minutes ago, whether or not the seller marked it ready. The constant `NOT_COLLECTED_GRACE_MINUTES` lives in `packages/shared` and is used by the customer app and the Office logistics API. The seller portal has its own 120 in its code and should import the shared one.
- **Cancel after acceptance:** there is no cancel once an order is accepted, so a not-collected order can only be completed (hand over with a reason) or left to Office.
- **Pickup row hint and point open state:** the customer's pickup row shows "Free" plus hours, not "today from 12:30", and there is no "Closed now" state on a point, because the API has no per-point open state.
- **Pickup code in Office:** Office shows whether the code was entered or skipped, not the code itself (the design card says so; the API does return it).
- **Office gaps:** no Open chat or Add internal note (no mechanism in Office), no "who entered it" name (only an id), orders list is cards not a table, no set-by column or revert, carrier-guide editing deferred (no backend).
- **Seller deviations:** pickup points are inline on the fulfilment page (not a separate route), the editor is a modal side panel, the slot timer lives in the seller's own `due-chip.tsx`, delete and deactivate confirms do not show the open-order count, and the preview line approximates the API slot logic.
- **Carrier names** are sent as typed, and the "Courier of mine" option is sent in the seller's language.
- **Checkout drop at the delivery step** is still not tracked anywhere.
- **Not run:** seller Playwright at 768 and the full language sweep, customer Playwright, any real-device or real-browser check of the customer app, Office dialogs and filters.
- **Migration** is still not applied to any database, and the real-concurrency test is still outstanding.

### Visual check, seller portal (2026-11-17)

Looked at in the browser with the design-review mock: the Delivery and pickup page (pickup points list; the editor with hours, slot settings and the live preview line "Tomorrow 10:00, 10:30, 11:00 and 19 more" with the shop's time and prep time), the orders list on a phone (pickup card with the slot timer and Hand over; delivery-request card with "Awaiting your carrier details" and Arrange delivery), the delivery-request order detail (the buyer's request block, then Arrange delivery), and the hand-over sheet (four code boxes, Hand over order, Hand over without code). All render cleanly. Two findings, both fixed afterwards: the longer "Ready for pickup" badge wrapped and cut off the customer line on a phone card (the header now wraps, so the badge drops under the name), and the detail page header ignored the ready and not-collected states the list showed (one `OrderStatusBadge` component now serves both; this was a real inconsistency, not only a mock gap). The seller portal now imports `NOT_COLLECTED_GRACE_MINUTES` from `packages/shared` instead of keeping its own copy. Not looked at: the Arrange delivery card after sending, the pickup point editor on a phone, the carrier guide, the Home rows, the customer app (it needs the API and a database, which are not running here) and the Office pages.

## 12. Completion status, 2026-11-17

Everything in sections 1 to 6 that does not need an owner decision is built and tested. What was added after section 11:

- **Carrier guides editable in Office (D9):** built-in texts and validation live in `packages/shared/src/marketplace/carrier-guides.ts` (one source for all apps); Office overrides are stored in `marketplace_settings` under `carrier_guides`; `GET /api/merchant/carrier-guides`, `GET/PUT /api/admin/carrier-guides` (permission `catalog.manage`, audited); the seller portal reads built-in text merged with overrides and never shows a blank guide; Office has a "Seller Guides" tab in Settings (per language, per text, 600 characters, "Use built-in text", unsaved bar, Russian marked as a draft). Not built: Save draft, Publish and versions (the API has no draft state) and an "Other" carrier guide.
- **Checkout funnel:** `marketplace_logistics_stats` returns, per way of receiving, buyers who opened checkout and buyers who placed an order; the Office Logistics tab shows a funnel table and a "Checkout drop, delivery request" tile. It is approximate (stated on the screen).
- **Internal notes:** `marketplace_add_note`, `POST /api/admin/marketplace/orders/{id}/note` (audited), hidden from buyer and seller, shown in the Office timeline; an "Internal note" box on the order panel and on the exception panel.
- **Open-order counts:** `GET /api/merchant/pickup-points` returns `openOrders` per point and the seller's deactivate and delete confirmations state it, in six languages.
- **Release:** `supabase/deploy/pickup-and-delivery-requests.sql` (file 22 in `RUN-ORDER.md`, same as the migration plus a header, with the repo's lock timeout), checks in `verify-all.sql`, and the owner steps in `docs/runbooks/owner-steps.md` section 19 (order of release, pilot, what to watch, rollback).
- **Migration compatibility:** `api/tests/marketplace/pickup-migration-chain.test.mjs` applies every migration from the marketplace lifecycle on, then ours twice, on PGlite: it applies, it is safe to re-run, it keeps the earlier seller alert roles, and the deploy file equals the migration.

Checks at this point: typechecks (api, seller, mobile, office, shared) clean; marketplace 63 tests, merchant 259, shared 35, contract 2; locale and design checks pass.

**Not built, on purpose (decisions recorded above):** a "today from 12:30" hint and a per-point "closed now" state on the pickup row (availability is kept out of the quote so the submit check stays stable); Office "Open chat" (Office has no chat view); the pickup code itself in Office (the design card says only whether it was entered); a cancel after acceptance and any automatic handling of a pickup nobody collects (needs the owner's refund policy, D6); payout timing for delivery requests (D7).

**Needs an owner:** D6 and D7 answers; approval of the Russian carrier guides; the pilot city and stores; applying the migration (runbook section 19).

**Not verified:** the customer app and the Office pages have never been rendered with real data (the customer app needs the API and a database; the Office smoke test ran on empty mock data); the seller Playwright specs were not re-run after the latest changes; the two-buyers-one-last-slot race on a real database (the advisory lock is the protection; needs one run on staging); nothing is committed.
