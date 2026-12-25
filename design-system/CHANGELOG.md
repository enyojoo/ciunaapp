# Changes

Hand-written highlights, newest first. The full list of changes on the Changelog page comes from git and needs no upkeep.

## December 25, 2026

- **iPhone app, first full run on the native build:** checkout opens as its own screen instead of a card stacked on the cart; a link or notification opened over the cart is no longer hidden behind it; the cart shows its title and close button; swiping a recipient shows Edit and Delete instead of opening the form; delivery time on store cards moved to the right, clear of the logo, and is no longer repeated under the name; store names stay on one line with the checkmark beside them, on store and product cards, and a closed store just says "Closed" (its page says when it opens); countries and languages show their names instead of codes.
- **Communities:** chosen from a pill in the Food and Mart header beside the city, with a searchable sheet, instead of a row of chips. New stores are asked which communities they serve when they join, and the setup checklist reminds those that skip it.
- **Web app on the home screen:** Add to Home Screen gives the Ciuna icon and opens in its own window without browser bars.
- **Support:** the common questions and the help search are gone. It is now Message us, topics, My requests and how to reach us.
- **Signed-in devices:** a screen of its own, opened from Security. Each phone or browser shows its name, flag and rough place, last use and its own Sign out, with one button for all the others.
- **Send without dashes:** when the fee can't be confirmed, the fee and total keep their loading bars, a small line says "Still confirming the fee." or what is wrong (no connection, fee service down), and the app keeps asking by itself. The limits and fee lines are smaller.
- **Send messages stay put:** the transfer limits sit in the amount card under They get, fee messages sit inside the Breakdown, and both keep their space so the screen never jumps. Long amounts shrink to fit.
- **Experts home:** Featured is one sliding row, and the category chips moved into the same Filters sheet Food and Mart use, on All experts and All services too.
- **Expert page header:** the same as a storefront. A band in the colour of their field runs under a clear bar with Share and favourite, the photo overlaps it, and on scroll the bar turns solid with the expert's name.
- **Expert page:** one About card says which languages they speak, how you meet and their credentials, each with a label.
- **Storefront products:** each dish is its own white card instead of a line on the page colour. In a Food menu the + sits at the end of the price line, so nothing covers the dish; on cards it is smaller and white. The category label that sat under the + in Mart is gone, as the chips already say it.
- **Storefront facts:** one card with the store's own words, the languages it speaks and its minimum order. Pickup place, hours and notes open from one row, so products start higher. Sellers can now change their languages after joining.
- **Service photos:** an expert can add a photo to each service. It shows on the card, the service page and the booking card, and Office reviews it. Services without one keep the drawn picture.
- **Storefront header:** once scrolled, the store name starts beside Back on one line and no longer runs under Share.
- **Booking card:** one card on the time and Review steps. Review shows the time you picked in your own zone; it used to switch to the expert's.
- **Booking a session:** what you are booking comes first, then the time. The step bar shows only real steps, and Back from Review returns to the times.
- **Open service:** starts with the same picture as its card, where a product shows its photo.
- **Service cards:** each expert service has its own Book button, or Ask price when the price is agreed later.
- **Header buttons on iPhone:** Back and Add show as one button; iOS no longer draws a second circle behind them.
- **Bottom bars:** every screen uses the one bar with proper space under the button and one button height. On a live order, Message seller is there once, with a chat icon that carries the unread dot.
- **Send follows Office's limits:** the minimum and maximum set in Office drive the whole amount step, and Office refuses a limit outside what the bank takes.
- **Order progress:** the last step no longer runs past the card on iPhone and Android.
- **Product options:** option rows are centred on iPhone and Android.
- **My communities:** shoppers can say which communities they shop from. Those stores come first, a daily Discover other communities row shows the rest, and nothing is hidden. Kept on the device only.
- **Product card quantity:** smaller (28px) and always in place: – 2 + stays while the item is in the cart instead of folding into +2.
- **App icon and launch screen:** the four-circle mark replaces the placeholder on iPhone, Android and the browser tab (`design-system/scripts/build-app-icons.mjs`).
- **Missing page:** an old or wrong link now shows a designed page with a way home, in all six languages.
- **Service line icons:** Assistant, Insurance, Experiences, Gift Packs, Move and Home have their own drawn icons, and the four new lines their own tints. Same drawings in the app, Office and BrandAssets, with SVG files.
- **Verification:** one card, one line and one button per state. The limit card, repeated intro, Refresh button and link expiry are gone, and the page updates by itself while checking.
- **Office menu:** five groups that open and close, with related pages as tabs. Pages and tabs stay loaded, so switching is instant.
- **Office hub services:** icons in the list, the real Home tile as preview, wording per language, and Remove image.
- **Office compliance:** alerts, cases and rules, with evidence, notes and escalation (needs `office-controls.sql`).
- **Office reviews and money:** second identity reviewer, automated checks, market rate and margin, payment reference format, staff countries and removing a lost authenticator (needs `office-controls.sql`).
- **ServiceTile fix:** the expert service card had the same name and was drawn in place of the Home tile; it is now `ExpertService`.
- **Security fix:** the payout amount of a transfer is always worked out on the server, never taken from the app.
- **Web matches the phone app:** the wide sidebar, header and Activity use the same icons, tints, filters and unread counts, and iPhone, Android and web now draw one icon set.
- **Coming soon:** Office sets any service line to Live, Coming soon or Off. Move and Home stay on Home as Soon (needs `home-soon-tiles.sql`).
- **Large text:** customer screens reflow instead of squeezing words or running off the edge.
- **Mobile money:** recipients can be paid to a mobile money number for currencies Office switches on (needs `mobile-money.sql`).
- **Region:** the region pack is fuller and the region chip is ready for a second country.

## December 24, 2026

- **One component set across the app:** shared icons, Segmented, sheets, section headings, pictures, currency pill, and Button and Chip variants; large titles collapse on scroll.
- **Empty states and brand:** the four illustrations from BrandAssets, and the logo mark and white logo.
- **Product cards and progress:** the add button shows +N once in the cart and opens the stepper on tap; order progress runs across when collapsed.
- **Office:** one status badge and stat tile; column choice and CSV export on the main tables; saved views on Users and Transactions.
- **Seller:** saved replies, repeating new-order sound, emailed payout code and authenticator sign-in (needs `seller-screens.sql` run again).
- **Office:** KYC claims and notes, payout holds, limit effect counts, listing checks, moderation flags, merchant orders and staff IP in the audit log (needs `office-screens.sql`).
- **Sign-in:** authenticator code step in the customer app and Office.
- **Holds and hints:** transfer holds and referral hints in Office; "Collect by" date for store pickups; team invites are emailed.
- **Security fix:** customers can no longer change their own transfer's status through the API.
- **Store pages:** clear header over the cover, category chips that stay, and Food as a menu list.
- **Verification:** three steps (Document, Photo, Review).
- **Phones and receipts:** Russian numbers format as typed (first region pack); receipts have a line for the company's legal details.
- **Seller order timeline:** done steps in green with the latest one highlighted.
- **Customer app:** photos in order chat (Seller shows them), a transfer attached to its support request, a signed-in devices list with sign out per device, and hints under account numbers. Needs `customer-screens.sql`.
- **Soon tiles:** Office can mark a service line as Soon (run service-line-soon.sql first).
- **Send on a laptop:** the steps sit in a readable column with the summary beside them, and choosing a recipient opens a dialog. Activity keeps its totals at the side from 1280px.
- **Limits:** the smallest and largest single transfer are shown when set, and the card now matches the daily and monthly meters and the request for a higher limit.
- **Order chat:** status changes (paid, accepted, ready, delivered and so on) appear between the messages at the time they happened.
- **Office confirmations:** saving, approving and similar actions now confirm with a short toast at the foot of the screen; errors stay in place until dealt with.
- **Pay by SBP sheet:** on phones the bank page now gets the height of the sheet, the amount and countdown share one line, and the unpaid-request reminder is a quiet line above I'll pay later.
- **Send card:** the Pay by SBP sheet is drawn as it works: the SBP page with the bank list inside the sheet on phones, and a QR code with Copy payment link on wide web screens.
- **Order page:** what was bought now sits under the seller, above pickup or delivery details and progress. The pickup code still leads once an order is ready.
- **Pay by SBP:** once the payment is confirmed, the sheet says so in your language, then closes by itself and opens the order.
- **Loading:** Send, checkout and order chat show placeholders in the shape of what is coming instead of spinners, from one skeleton component.
- **Amounts:** Seller and Office now follow the chosen language like the customer app (`12 500 ₽` in Russian and French, `₽12,500` otherwise), and Office shows currency symbols instead of codes.
- **Missing pictures:** products and store covers without a photo show the line's tinted tile and icon, and stores and experts show a monogram, square for stores and round for people.
- **Office support:** the customer's verification, latest orders and earlier requests sit beside the conversation; refunds are made from the linked order.
- **Office:** support requests show how long is left to reply, marketplace orders name the merchant and filter by Food, Mart or Experts, and payouts can be exported as CSV and approved in bulk.
- **Paying:** the order's total is shown large with a Pay button pinned to the bottom in the store builds, checkout shows the pay-by time, and the Send rate shows when it is updating.
- **Order help:** Report a problem asks what happened, and requests about an order are listed on the order so the conversation stays there.
- **Drafts and errors:** the product editor saves a draft to the server as the seller types, so it can be continued on any device and is listed under Unfinished in the catalog (needs `product-drafts.sql`), sign-up and reset code errors show under the field, and the Russian tab labels are shorter (История, Входящие).
- **Office gaps:** table headers stay in view while scrolling, the audit log has a Refunds filter, catalog review can show unclaimed listings, and the experts list shows each expert's credentials and their review state.
- **Seller profile:** store and expert names per language, a cuisine line for Food stores and an intro video link for experts, shown in the customer app. Needs `profile-fields.sql`.
- **Seller gaps:** the services list shows each session's format, the statement saves as a PDF, and a team invite link now works, including through sign-in. Sign-in also refuses a return address that points to another site.
- **No cut-off text:** across the customer app, Seller and Office, names, titles and descriptions now wrap in full instead of ending in "…". Amounts stay on one line.
- **Customer app, shared parts:** one quantity stepper for the cart and product page; Google sign-in first on Android; messages appear above the tab bar; the active tab has a tinted pill; store logos on product cards use the shared square avatar. Home tiles show the artwork uploaded in Office; PIN keys give a light tap and a wrong PIN shakes the dots; wrong-code messages sit under the code boxes. Empty screens have a picture glyph, and the Activity tab counts orders waiting on the customer. Order, service, checkout, recipient, verification and referral screens load with placeholders instead of a spinner. The receipt PDF carries the logo, and filter chips wrap at large text sizes.
- **Office in Russian:** a language switcher in the top bar (English and Russian) and every Office page translated. It replaces the region control, and the sidebar no longer says "Office" under the logo. Text that customers or merchants receive stays as it was.
- **Office pages rebuilt to their cards:** users, KYC, compliance, transactions and a full transfer page, merchants and their review, experts, catalog review, marketplace orders, payouts, rates and fees, limits, referrals, audit log, sign-in, hub services, reviews, payment methods, roles and support. Where a card shows something the server cannot do yet (holds, fraud flags, AML alerts, bulk payout approval, regions), it is left out.
- **Office matches its design:** the theme, Onest font and controls are now the same as Seller, and the sidebar, top bar and dashboard follow the `OfficeDashboard` card. The dashboard counts every transaction, with recent activity, customers and service lines.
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
