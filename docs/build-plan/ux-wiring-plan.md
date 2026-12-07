# UX wiring plan (2026-11-27)

Goal: close the open UI and UX items across the customer app, Seller and Office on the foundation already built, ship to `main` and the live database (no staging). Decisions are recorded in `design-system/guides/80-decisions.md`, section "Decisions of 2026-11-27".

## What the audit found
- Built already, but the older status pages said otherwise: chat quick replies (customer `mobile/app/orders/[id]/chat.tsx`, seller `seller/components/messages`).
- Rendered for the first time: customer checkout in pickup and delivery-request modes (`checkout-pickup`, `checkout-request` captures). Fixed spacing before the new sections, a generic warning shown while only a time was missing, and an eager phone error.
- Office smoke test (37 pages) and the Seller browser suites run clean in mock mode.

## Decisions (short)
Keep sidebar and expert tiles; keep product categories; static home slides; no support attachments in v1; cut the desktop chat panel and "Popular near you"; uncollected pickup is Complete or Cancel by the seller, never automatic; seller paid on Delivered; Russian guides ship as editable drafts; pilot is Moscow with existing pickup stores; slot race guarded by the advisory lock and watched in Office.

## Release (no staging)
1. Backup, then run SQL files 17 to 22 and `verify-all.sql` (`supabase/deploy/RUN-ORDER.md`).
2. Deploy `main` (API first, then apps). The API tolerates SQL not yet run.
3. Checkout is on for every hub service line that Office has enabled. Delivery requests are on per store (file 23) and a seller can switch them off.
4. Watch Office Exceptions and Analytics, Logistics.

## Not built, by decision
Desktop top navigation, expert list rows, cuisine chips, Office-managed slides, support attachments, desktop chat panel, "Popular near you", automatic pickup refunds.
