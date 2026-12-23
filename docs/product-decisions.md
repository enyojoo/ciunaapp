# Design decisions

Resolved so build work can start. Change a decision here first, then the tokens and cards.

## Colour
- Controls use `--primary` `#CD4B0E` with a white label (4.56:1). Hover `--primary-hover`. Orange text and links use `--primary-text` `#C2410C`.
- The logo orange `--brand-primary` is for the logo, illustrations and large decorative areas only. No small text and no control fills.
- Every customer, Seller and Office control follows this. The dark-ink-on-orange idea from the first plan is dropped.

## Placeholder numbers (shown on cards, not facts)
All figures below are examples drawn on cards. Each is configured in Office or the database and must not be hard-coded in an app.
- KYC limits per month (level 1, 2, 3): drawn as ₽50,000, ₽600,000, ₽2,000,000. Source of truth: Office compliance settings.
- Referral tiers 0.5%, 0.75%, 1% and payout minimum: Office referral settings.
- Launch commissions food 8%, mart 6%, experts 12%, withdraw fee 1%: Office fee rules (money settings for hold days and minimum payout).
- Support reply times: shown only if Office sets support hours; otherwise no promise is drawn.
- Telegram link expiry 10 minutes and team invite expiry: configuration constants set in the API.
- Names such as Ada K., Grace T. and "Block appeals" are sample data.

## Product choices
- Seller phone nav has 5 items: Home, Orders, Messages, Catalog, More. Earnings, Reviews, Profile and Settings live under More. Expert sellers see Services and Bookings in place of Catalog and Orders.
- Customer tab is titled "Account" in the design cards; the built app says "More". Keep "More" until a copy review, then change both.
- Payout destinations are SBP or a bank account. Card numbers are not accepted. "Withdraw via Ciuna Send" shows as Coming soon.
- Providers are named only in Office. Customer and Seller screens say payment method names only (bank transfer, SBP QR, pay online).
- Biometric prompts use the `scan-face` icon until a fingerprint glyph exists.
- Features marked "New" in a card's Upgrade section are proposals. Build them only through the plan in `docs/design-to-build-plan.md`.

## Resolved product decisions (replace every "decision needed" in `docs/build-plan/*`)

Defaults chosen for Ciuna's interest: protect money and customers first, launch small, make every number configurable, defer anything that needs a vendor or legal sign-off. A value here is the seed; Office or settings own it afterwards.

### Customer app
1. **Delivery model:** sellers set pickup details and delivery zones (city, district, fee) in Seller; Office can override per merchant. Minimum order and delivery fee come from the zone. A zone the buyer's address is not in shows "This store does not deliver to your address".
2. **Opening hours:** a closed store is browsable but checkout is blocked with "Opens 9:00". No pre-orders at launch.
3. **Gallery and options:** multi-image gallery (up to 6). Product options (size, extras, with price differences) are built (2026-12-24); see "Decisions of 2026-12-24".
4. **Report a problem:** "Contact support" opens a request pre-filled with the order. Contesting an accepted or completed order is a dispute (see "Decisions of 2026-12-24"). Refunds are decided by Office from the order.
5. **Support:** launch with a request form, email and Telegram, handled in Office. No live in-app chat and no promised reply times unless Office sets support hours. The conversational assistant is deferred; keep the existing errands queue.
6. **Account deletion:** blocked while there are open orders, pending transfers or a referral balance. Otherwise personal data is erased or anonymised; ledger, transfer and tax records are kept as the law requires and the dialog says so in plain words (legal reviews the text).
7. **KYC:** three levels (verified email and phone; government ID; ID plus address proof). Limits per level are Office compliance settings; seed values are conservative and compliance must confirm before launch. Rejection uses templated reasons.
8. **Expert bookings:** the expert must accept (Awaiting, then Confirmed). The customer is refunded in full if the expert declines or does not reply in 24 hours. Customer cancellation is free until 24 hours before the session. The meeting link is entered by the expert.
9. **Chat quick replies:** customer-visible (owner decision, 2026-10-17). They fill the composer and never send on their own; customers can still type free text.
10. **Desktop Home greeting and referral plate:** not built.
11. **Favourites:** live under More and as hearts on cards, not in Activity.
12. **Web UI kit:** `web/` adopts `@ciuna/ui-web` for all new and touched screens; old `web/components/ui/*` are removed as screens migrate. `web/locales/*` is deleted once `packages/shared/src/locales` is the only source.
13. **Header:** search is a field on Home and in the header on desktop; Favourites is in More.
14. **Customer web desktop shell:** a top nav (logo, search, cart, Account), not the 224px sidebar. Update the built web shell to match the cards.
15. **Tab name:** "More" everywhere; the cards' "Account" is corrected.

### Seller
1. **More:** a full page on phones (deep links and back button work), a sidebar on tablet and desktop. The business switcher and language picker are sheets.
2. **Top-bar search on desktop:** not built; show account menu and notifications only.
3. **Low stock:** default threshold 5, editable per product.
4. **Documents expiring:** warn 30 days before expiry (Office setting).
5. **Expert credentials and spoken languages:** build, reviewed by Office, shown with the verified badge. Intro video is deferred.
6. **Email time zone:** show the recipient's time zone with its abbreviation, and for bookings show both zones. Add `time_zone` to users, defaulting from the browser or the service zone.
7. **Ciuna Send payouts:** stay "Coming soon" until manual payouts have run cleanly for a full month with real merchants.
8. **Web push:** build after launch; Seller alerts at launch are email and Telegram only, and the copy says so.

### Office
1. **Roles** (six roles; the matrix is `api/lib/admin-roles.ts`). `admin`: everything except managing the Office team and second approval. `super_admin`: everything including roles and settings. `ops`: merchants, listings, orders, bookings, experts, catalog, reviews; no money movement. `finance`: payouts, fees, refunds, money settings, rates, export; read merchants. `compliance`: KYB, KYC, compliance cases, audit; read users. `support`: read everything except payout details and provider data; add notes; cancel orders under a cap; no refunds. Every denial hides the control and the API returns 403.
2. **SLA targets (seeds):** merchant application 24 h, listing review 12 h, payout 48 h, KYC 4 business hours, support request 1 business day. Breaches show "Over by". Office can change them.
3. **Listing review scope:** new listings, and edits to title, description, photos, category or what is sold (including option names), send an approved listing back to review and hide it until approved. Price, stock, availability, hours and preparation time changes stay live. Templates: prohibited item, unclear photos, wrong category, missing information, price or description misleading, contact details in listing, duplicate listing, other (free text).
4. **Compliance cases and sanctions screening:** deferred; launch relies on KYC and KYB review plus the audit log. Choose a screening provider after the pilot.
5. **Disputes:** customers can dispute an order or booking; Office resolves it from the order (see "Decisions of 2026-12-24").
6. **Referral block:** already-paid rewards stay; pending rewards are cancelled.
7. **Payout reveal and providers:** only finance and super_admin see payout details and provider names; every reveal is logged.
8. **Dependencies:** add `cmdk` and `@ciuna/ui-web` to Office.

### Money and platform
- Seed settings: hold 3 days after completion for goods and 2 days after the session for experts; minimum payout ₽1,000; payout fee 0% at launch (built, off); commissions 8% food, 6% mart, 12% experts until the pilot data says otherwise. The "1% withdraw fee" on cards is an example only and should be shown as 0 until finance sets one.
- Payouts keep the existing steps (approve, then mark paid with a reference). No extra second-person rule at launch.
- Chat translation: Azure AI Translator (supports en, ru, fr, es, zh-Hans, pt) behind a provider interface; the original text is shown if the provider fails. Needs `AZURE_TRANSLATOR_KEY`, `AZURE_TRANSLATOR_REGION` and endpoint in the API env. Push: Expo push for native, web push after launch.
- Maintenance mode is enforced in the API for all clients; money routes return 503 and apps show a banner.
- PIN stays a local device lock for launch; a server PIN needs its own security review.
- Rate limits at launch: auth 10/min per IP, chat 30/min per user, search 60/min per user, checkout 10/min per user, uploads 20/min per user.

### Send money (added)
- Finance changes rates and markups directly. No second approver. Every change is audited with who, old value, new value and a short note, and values outside the allowed bounds (markup 0% to 5%, no negative spread) are refused. A stale corridor rate blocks new transfers on that corridor and shows a plain "paused" state to customers.
- Limits are edited by compliance and super_admin only; finance sees them read-only.
- Compliance has read-only access to Send operations.
- All rates, markups, fees, limits and provider ids on Send cards are sample data.

### Final seeds and deferrals (no outside sign-off needed to build)
- All numbers are Office-editable settings; the values below are the launch defaults and ship as seeds in a migration. Nobody has to approve them before the build; Office changes them later without a deploy.
  - Send limits per month by KYC level: level 1 ₽50,000, level 2 ₽600,000, level 3 ₽2,000,000. Per transfer minimum ₽500.
  - Commissions: food 8%, mart 6%, experts 12%. Payout fee 0%. Minimum payout ₽1,000. Hold 3 days (goods) and 2 days (experts).
  - Referral: rewards 0.5%, 0.75%, 1% by tier on the transfer fee, minimum referral payout ₽1,000.
  - SLA, rate limits, expiries as listed above.
- Telegram alerts are built but stay off until `TELEGRAM_BOT_TOKEN` is set; at launch Seller alerts are email only. Create the bot later with @BotFather.
- Provider accounts are obtained in parallel to the build; code reads keys from env and every provider call sits behind an interface with a fake for tests: Azure AI Translator, Expo push, SES (existing), YooKassa and Bitbanker (existing).
- Account deletion text (final, English; translate to the other five languages with the standard strings process):
  - Title: "Delete your account?"
  - Body: "We will erase your profile, saved recipients, addresses and favourites. We must keep records of your payments and transfers for 5 years because the law requires it. They stay on file without your profile details and are used only for legal and security needs. You cannot undo this."
  - Blocked: "You can't delete your account yet. Finish or cancel open orders and transfers and withdraw or use your referral balance, then try again."
  - Buttons: "Delete account" (destructive), "Keep my account".
  - Retention is a setting (`retention_years`, default 5) so it can follow legal advice without a code change.

### Marketplace payment (corrected)
- Marketplace orders (Food, Mart, expert bookings) are paid in YooKassa's payment frame, not in a method list drawn by Ciuna. Web uses the embedded widget; native uses the YooKassa SDK (`gatewayMode` embedded or native in `mobile/components/marketplace-checkout.tsx`). The customer picks bank card, SBP or another method inside that frame.
- Our checkout therefore has no "Pay with" list. The last step shows the order summary, the total in RUB and one primary button "Pay ₽X" that opens the payment frame. After it closes we show the states: opening, waiting for confirmation ("Checking payment. Please don't pay again."), paid, failed with "Try again", cancelled. The method chosen is shown afterwards only as the name YooKassa returns (for example "Bank card ····4242" or "SBP").
- Customer copy still avoids naming the provider in our own text ("Pay securely", "Payment"); the frame carries its own branding, which is expected. Office may name YooKassa.
- Send is different: its payment methods (SBP QR, bank transfer) are drawn by Ciuna and stay as designed.
- Design cards to change: `MarketCheckout`, `OrderSummary`, `ExpertBooking` (pay step), `Cart` (no methods), `ProductPage` and `CustomerTransactions` only if they show a method list.

- CORRECTION (supersedes the "full screen" line that was here): the provider frame opens inline on the same checkout screen, below the order details and summary, exactly as the app does today. It is not a separate screen and not a sheet or drop-up. The order summary stays visible above it; the frame appears under it (web: embedded widget in the page; native: follow the current Expo behaviour, to be confirmed by running the app).
- The earlier "Marketplace payment (corrected)" list above stays valid except where it says our last step has one "Pay ₽X" button that opens a frame: confirm against the running app whether the frame mounts automatically under the summary or after a button press, and draw that.

## Rule: the current product wins over a weaker card
Applies to every surface (customer Expo and web, Seller, Office). The cards are not automatically better than the shipped UI. For any screen or component: compare the running product with the card first. If the product is better (visual hierarchy, density, clarity, feel), keep the product and upgrade the card to match it. If the card adds something clearly better (missing states, desktop layouts, accessibility, role hiding), adopt only that on top of the product. Never restyle a better screen to match a weaker card. Differences are logged in `docs/build-plan/design-reconciliation-<surface>.md`, and the cards are then updated from those logs ("Current" frame faithful to the product, "Improved" frame for the additions).

## Rule: a screen is not done until its API and data exist
Every screen or component built from a card ships with the endpoints, migrations (additive, in `supabase/migrations/`, plus the same SQL appended to a `supabase/deploy/*.sql` file the owner can paste), tests and types it needs. Nothing is left "blocked on the API". Code must also degrade gracefully when a new table or column is not yet applied on the live database (feature-detect and show an empty or unavailable state), so the work is never gated on running SQL. New endpoints follow the permission matrix (`adminRoute` / `merchantRoute`), write audit rows for mutations, and keep changes additive for installed native apps.

## Decision (2026-10-16): the customer app matches the design system
The customer app (Expo `mobile/` and `web/`) is to match `design-system/` and is no longer a reference for its look. This reverses the earlier "current product wins over a weaker card" rule for the customer app only; Seller and Office keep the rule as written.

- Build screens to the Improved frame of each card, using the design tokens and `components/bundle.css` shapes.
- Native stores cannot be force-updated: changes ship additively, and screens that change behaviour sit behind flags until the store build has them.
- Checkout and payment contracts stay frozen; only presentation changes.
- Exception (owner, 2026-10-16): ProductCard and StoreCard in the customer app stay as they are today. Every other customer surface matches the design system.
- Home has no orange hero billboard, and Home tiles always use the drawn service-line icons. Office image uploads (`icon_url`) are not shown on Home.

- Home header (owner, 2026-10-16): Support is removed from Home. The profile avatar sits where it was, right of Refer; it opens the profile. Applies to the Expo app, web, and the CustomerHome card.
- Avatars are round and carry a 1px hairline border (owner, 2026-10-16). The app avatar and the design `.avatar` both follow this.
- Home hero returns as a slider (owner, 2026-10-16). It sits under the search field and above the tiles. Slides are restrained cards built from the service-line art (not an orange billboard), auto-advance every 5 seconds, pause while the user touches it, swipe to change, and dots show position. The slide list is a data source so Office can add ads later: each slide has a title, one line, an optional link, and a label such as "Ad" when paid placement is shown.
- Customer Home header is sticky (owner, 2026-10-16): logo, Refer and avatar stay fixed at the top. Search, the hero slider and the tiles scroll under it. The hero slider is not sticky. The tab bar stays fixed.
- Product cards use the design's Improved frame (owner, 2026-10-16), which overrides the earlier exception that kept the current product card. Store cards are not changed by this.
- Customer Home has no search field (owner, 2026-10-16). The hero slider is about 124 px high and shows next steps (refer, weekly pick, back in stock), not service repeats, so Home fits on one screen without scrolling. The header stays sticky.
- Hero banner says what Ciuna is for (owner, 2026-10-16): a home for people living abroad, not the services. Three banners: "Home is wherever you are", "Be understood, anywhere", "Your family, a few taps away". Gradient from the old hero, deepened for white-text contrast. Height follows the screen (19% of the height, 128 to 176 px) so Home fits on small and large phones.
- Product cards revert to the previous app card (owner, 2026-10-16). The Improved product card put the add button over the price row, so the app keeps the earlier card (`mobile/components/product-card.tsx` restored from before 74b6665a). The ProductCard card's Improved frame needs a redesign before it is used again.
- Store page (owner's revert kept): store cover uses the line's art until stores upload covers; the logo is round with a white ring and falls back to the store's initial. Product cards stay on the earlier card (see the revert decision above).
- Product card name is one line with an ellipsis, and every card reserves the same slots (name, delivery line, store line, price row), so cards in a row are the same height (owner, 2026-10-17).
- **Order support link:** the link on the order page keeps the text "Contact support" (owner decision, 2026-10-17). The OrderTracking card's "Report a problem" wording does not apply.
- **Store hours, minimum order and delivery time (owner asked to build these, 2026-10-17):** hours are a weekly schedule per store in the store's own time zone; a store that sets no hours is never shown as closed. A closed store shows a Closed line and a dimmed card, and checkout is blocked while it is closed (owner decision, 2026-10-17, answering question 2 of the customer-app plan): the cart disables Checkout with the opening time, checkout shows a closed banner, and placing the order fails with STORE_CLOSED. Customers can still browse and add to the cart. The minimum order applies to delivery only, is set per store in one currency, and is enforced when the order is placed (pickup has none); it is only checked when the product currency matches. Delivery time is set per delivery area. Experts: spoken languages come from the seller profile, the time zone is set by the seller, and the verified mark shows two tiers (individual, registered business) from the KYB tier.
- **Hub top bar (owner, 2026-10-17):** every screen in the Food and Mart stack (Food home, store, product, cart, checkout) uses one top bar: white, hairline underneath, bordered 40px back chip on the left, optional title, actions on the right (favourite then cart, plain 40px icons). Store and product have no title in the bar because the page carries its own heading. The store header under it has fixed slots (cover scaled to screen width, round logo overlapping it, one-line name, one-line location, one status line) so every store looks the same size.

- **App lock (owner, 2026-10-18):** the PIN is optional and never required (we hold no funds; every transfer needs an explicit action). Biometric unlock is the quick path when a PIN is set; 5 wrong PINs sign the user out, with "N attempts left" from the 3rd miss; no timed lockouts.
- **AI assistant (owner, 2026-10-18):** not built. The unlinked errands stub screen was removed from the app. The errands API and the Office Assistant queue are left as they are.
- **Account deletion (decided 2026-10-18, retention period to be confirmed with compliance):** in More, blocked while an order is in progress, a transfer is processing or a refund is pending. The account is closed and signed out at once; personal data is removed after 30 days; transfers, orders and ID checks are kept without personal details. Office can restore within the 30 days.
- **Send limits (2026-10-18):** Office sets the amounts per level and currency (Office > Send limits); nothing is seeded, and a level with no limit is not capped.
- **Notifications (2026-10-18):** order status (paid, accepted, started, complete, cancelled, refunded), seller chat messages and support replies, each switchable in More > Notifications. Order events are sent once, from a per-minute job.
- **Paused store (2026-10-18):** a seller can pause the store; it behaves like a closed store (checkout blocked) until switched back on.
- **Receipts (2026-10-18):** PDF through `expo-print` and `expo-sharing` (Expo-maintained); no third-party PDF library.
- **Cut for v1 (2026-10-18):** seller rating on the order, chat response-time line, Popular near you, translation hint, delivery fee and minimum per area (minimum stays per store).
- **Customer web (2026-10-18):** the customer web is Expo web. The Next `web/` app is not ported to the customer redesign.

- **Transfer history (2026-10-19):** every transfer status change is recorded with its time (`transfer_events`); the transfer screen shows those times with their time zone, and the customer is notified on payment received, delivered, failed and refunded (at most four per transfer), switchable under Notifications.
- **Booking reminder (2026-10-19):** one push about an hour before each confirmed booking. The meeting link the expert adds shows on the order with a Join button.
- **Security (2026-10-19):** the PIN is switched on or off in More > Security; the app asks for it again after 60 seconds in the background; biometric unlock is a switch next to it.
- **Passwords (2026-10-19):** at least 8 characters on sign-up, with the rule shown live.
- **KYC (2026-10-19):** the hosted verification flow stays; guided in-app document capture is not being built.
- **Payment window (2026-10-19):** an online transfer must be paid within 15 minutes of creation; unpaid ones are cancelled automatically and the customer sees "The payment time ran out. You were not charged." The customer can cancel a transfer that is still waiting for payment.
- **Expert times (2026-10-19):** with no open times the profile offers Notify me; the customer gets one push when times appear.
- **Quiet hours (2026-10-19):** optional window (default 22:00 to 07:00) in the customer's own time zone during which pushes are held.
- **Store delivery line (2026-10-19):** the store header shows the cheapest delivery fee and the delivery time range, or "Pickup only".
- **Activities (decided 2026-10-19):** the customer list of transfers, orders, bookings and payouts is called Activities everywhere (tab, page title, `/activities`; desktop card CustomerActivityWeb). "Orders" stays as a filter chip and for single orders (`/orders/[id]`). No redirects from `/orders` or `/transactions`. "Hub" is not shown to customers.

- **MVP logistics (team decision, plan approved 2026-11-17):** Food and Mart launch with two ways to receive an order and no courier API, geocoding or map. Plan: `docs/build-plan/pickup-and-delivery-request.md`.
  - **Pickup:** the seller sets pickup points (address, note, weekly hours, slot length, prep time, days ahead, capacity per slot). The buyer picks a point and a slot at checkout and gets a 4-digit code; the seller enters it on hand-over. "Ready for pickup" is an order event with a push, not a new state. A point with no hours set behaves as today (text hours, no slot step).
  - **Delivery request:** the buyer gives address, phone, time window and a note. The seller arranges a carrier (Yandex Go, Boxberry, own courier) and records carrier, cost, expected time and tracking link; the buyer pays the carrier directly, Ciuna charges goods only. Seller marks Delivered.
  - **Zone delivery** stays for stores that already use it, under "Own delivery (advanced)", collapsed. No new zone features.
  - **Maps:** "Open in Maps" is a plain link from the address text. No Maps API, key or licence.
  - **Statuses:** "Ready for pickup" and "Not collected" are labels, not new colours. Not collected is amber, never red.
  - **Open (owner to answer):** refund policy when a buyer does not collect; when the seller is paid on a delivery request; who writes the Russian carrier guides.
  - **Fulfilment modes (built, 2026-11-17):** a product's mode stays one value. `pickup` is pickup only; `delivery` is any physical way the store offers (pickup, delivery request, own zones) and the buyer chooses at checkout; `digital` stands alone. Existing stores keep working; a store that already had a pickup location now also offers pickup to its `delivery` products. The minimum order applies to zone delivery and delivery requests, not pickup. Delivery requests are off until the seller switches them on.

## Decisions of 2026-11-27 (UX wiring pass, owner delegated the calls)

- **No staging.** Changes ship from `main` to the live database behind a backup, additive SQL, feature switches and the verify queries (`docs/runbooks/owner-steps.md` steps 4 and 18).
- **Desktop navigation:** keep the left sidebar. The top-navigation cards stay as a later redesign.
- **Experts directory:** keep the image tiles. List rows are not built.
- **Food and Mart chips:** keep product categories. Cuisines and tags need seller data that does not exist; revisit when sellers ask.
- **Home slides:** stay static in the app, in six languages.
- **Support attachments:** not in v1. Customers describe the problem in text; Office can ask for a screenshot by email.
- **Chat:** quick replies are built in the customer app and the seller portal. The desktop side panel is cut: chat stays a full-width screen. "Popular near you" is cut (needs order volume).
- **Pickup nobody collects:** no automatic cancel or refund. The seller marks Not collected, then Complete (no refund) or Cancel (full refund through the existing cancel flow). Office sees it under Exceptions.
- **Delivery requests, seller payout:** the seller is paid when they mark the order Delivered, the same moment as any other fulfilled order. Ciuna charges goods only; the buyer pays the carrier directly.
- **Russian carrier guides:** the built-in Russian texts ship as drafts, editable in Office, Settings, Seller Guides. A native Russian speaker should read them before the pilot.
- **Pilot:** Moscow, the stores that already have a pickup location (each gets one pickup point on the migration). Delivery requests are on for every store (file 23); sellers or Office can switch them off.
- **Slot race:** protected by an advisory lock in the order function; no live race run. Office, Exceptions, "slot conflict" is the alarm.
- **Seller Telegram alerts removed (2026-11-27):** email is the only seller alert channel for now. The Telegram connect screen, the link and webhook routes and the sender are gone; the old tables stay, unused. The customer support Telegram link is a separate feature and stays.
- **Sentry and heartbeat pings removed (2026-11-27):** errors are scrubbed and logged to Vercel; no vendor, no `SENTRY_DSN`, no `HEARTBEAT_URL_*`.
- **Supabase keys:** the API reads `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` first and only falls back to `NEXT_PUBLIC_SUPABASE_ANON_KEY`, so Vercel needs the publishable key only.
- **Web identity verification (2026-12-07):** the partner cannot allow framing, so on web the check opens in a small window from the Start tap, with Ciuna's drop-up showing the status. Native keeps the in-sheet WebView. No iframe.

## Decisions of 2026-12-24 (owner delegated the calls)

- **Disputes:** kept. A customer can open one at any time while the order or booking is accepted or in progress, and until 14 days after it is completed. While one is open (or under review) that order's earnings are held from payout, including earnings already released; a payout asked for earlier cannot be approved or paid if it would take the held money. Office staff who work orders get an email and the seller gets an alert.
- **Refunds:** `finance`, `admin` and `super_admin` only. A partial refund comes out of the seller's share by default.
- **Edited listings:** as in Office item 3.
- **Second approval:** off by default. Turn it on once two super admins exist.
- **Automatic card refunds:** off (`YOOKASSA_REFUNDS_ENABLED` unset) until tested with YooKassa test keys. Before switching on:
  - In the YooKassa account enable the `refund.succeeded` notification to the API's `/api/webhooks/yookassa`. There is no notification for a cancelled refund; Office sees the reason when it sends the refund, and can try again.
  - The test shop can test bank cards and YooMoney only. SBP cannot be tested there.
  - A partial refund must be at least 1 RUB and leave either nothing or at least 1 RUB. YooKassa accepts refunds for up to 3 years (less for some methods); card banks may refuse after 15 months. Its refusal is shown to Office.
  - Our payments send no receipt (54-FZ) object, so refunds send none. If YooKassa receipts are ever switched on for payments, partial refunds must send one too.
- **Saved addresses, email change:** customers can keep up to 20 delivery addresses. A new sign-in email takes effect only after the customer confirms it through the sign-in provider; Office can see the history.
- **Cities and categories:** Office adds and pauses cities and adds or retires categories; the built-in lists are the seed. A paused city offers no delivery. A retired category stays on the items that use it.
- **Announcements:** `ops`, `admin` and `super_admin` can send a notification to customers: at most 3 in any 24 hours, only to customers who have announcements on. Use it for service notices; marketing by push needs the customer's explicit opt-in under Apple's rules.
- **Promo codes:** deferred.
