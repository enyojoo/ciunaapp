# Changes

Hand-written highlights, newest first. The full list of changes on the Changelog page comes from git and needs no upkeep.

## December 24, 2026

- **Office pages rebuilt to their cards:** users, KYC, compliance, transactions and a full transfer page, merchants and their review, experts, catalog review, marketplace orders, payouts, rates and fees, limits, referrals, audit log, sign-in, hub services, reviews, payment methods, roles and support. Where a card shows something the server cannot do yet (holds, fraud flags, AML alerts, bulk payout approval, regions), it is left out.
- **Office matches its design:** the theme, Onest font and controls are now the same as Seller, and the sidebar, top bar and dashboard follow the `OfficeDashboard` card. The top bar shows the region (Russia, the only one today), and the dashboard counts every transaction, with recent activity, customers and service lines.
- **Screens:** every page of the customer app, Seller (food, mart, expert) and Office at laptop, tablet and phone widths, taken from the running apps (`npm run design:screens`).

## December 23, 2026

- **Office record pages:** the table is full width and a row opens the record in a sheet from the right (15 cards). The Office app does this since December 24.
- **One design system.** The two folders became one `design-system/`. The older version was removed (it is in git history), and product decisions moved to `docs/product-decisions.md`.
- **Same colours in the apps.** The token generator now reads this folder's `tokens.json`. The generated app files did not change.
- **Sidebar** grouped into collapsible sections with sub-groups.
- **This page:** change history and what is built in the code.
- **Arranged delivery:** the customer now gets a push when the seller changes the details.

## December 14 to 23, 2026: Seller

The Seller app moved ahead of several Seller cards. Where they differ, the app is the newer design and the card needs redrawing.

- **Orders:** steady countdown timers; wording by kind (Packing for mart, Send content for digital, Complete session for bookings).
- **Catalog:** a full-width table with sorting, row and bulk actions, export, and one create and edit panel.
- **Messages:** list and conversation side by side from tablet width, full-screen chat on phones, order status and needs-reply on rows, quick replies.
- **Settings:** one page with tabs for Business, Team and Alerts. Payouts and Security are sections of Business.
- **Support:** its own split page, like Messages.
- **Account menu:** opens from the business name (region and language, legal pages, sign out).

## December 16 and 17, 2026: Customer app

- **Paying:** the SBP page and QR code, expired payments shown as timed out, retry when the payment frame fails to load.
- **Speed:** faster first open and prefetching of the next screen.

## December 13, 2026: Version 2

- **Foundations:** warmer canvas, ink for selected states, per-service tints, Onest everywhere, money formatted by language.
- **Customer app:** rebuilt to the new design: sign in, Home, Food and Mart, product page, checkout, Send, Experts, Activity, Inbox, Account, Support, Legal.
- **Added along the way:** support photos, home slides managed in Office, notifications feed, service cities.
- **Seller:** new navigation for phone, tablet and desktop, with permission guards.
