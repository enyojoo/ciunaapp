# Ciuna Seller

The merchant portal for stores and experts. A seller runs the day from a phone, so every core task works at 375px; the desktop layout adds a sidebar and a board, not new tasks. Cards: `SellerMobile`, `SellerDesktop`.

## Problems this solves

- Home leads with numbers instead of what needs doing. The design leads with **Needs you now** (new orders with a countdown, bookings to accept, low stock) and puts two stat tiles second.
- Accept and Reject are buried in a detail page. The design puts them on the order card and pins them in the detail bar; Reject asks for a reason from a list.
- Fees are a surprise. The design shows **gross, Ciuna fee and what you earn** on every order and earning row.
- Forms are long single pages. The design splits them into sections with a sticky Save bar and autosaved drafts.

## Shell

- Phone: top bar with the store name and a store switcher, bottom nav of five (Home, Orders, Catalog, Earnings, More), the rest in More. Orders carries a count badge.
- 768px and up: 248px sidebar (logo, nav, store switcher at the bottom), top bar with search and notifications. Orders become a **board** (New, Preparing, Ready, Done) with the selected order in a 340px side panel.

## Principles

1. **What needs me now?** Actions before numbers.
2. **One task per screen on phones.** Lists open full-screen detail; forms use sections with a sticky action bar.
3. **Never lose work.** Autosave drafts, show unsaved state, confirm destructive actions.
4. **Time is money.** The SLA countdown is on every new order and in the page title; out-of-stock is one tap.
5. **Plain money.** Gross, fee, net, always.
6. **Many languages.** Language tabs on listing forms; the default language is required; a seller may ignore languages they do not serve.
7. **Alerts that reach the seller.** New-order push and sound on the phone, with an in-app banner and a repeat after two minutes.

## Orders

Statuses: New, Accepted, Preparing, Ready, Shipped, Completed, Rejected, Cancelled, Refunded (amber for in-flight, green for done, red for rejected or failed, neutral for cancelled or refunded). Order card: number and customer, items and fulfilment, total, SLA, and the single next action. Reject reasons: out of stock, too busy, closing early, address out of range, other (free text).

## Catalog and services

Product editor: photos first (camera or gallery on phone, drag and drop on desktop, crop to 4:3), title, price, stock toggle, options, then publish state (Draft, In review, Live, Paused, Rejected with the reviewer's reason verbatim). Service editor adds duration, price per region currency and an availability editor with time-zone display. Import from CSV with a dry-run preview.

## Earnings

A statement that adds up: orders, fees, adjustments, payouts. Payout request in one sheet with the method and the date it lands. Never show Office fee configuration; show the effective fee on each order.

## Onboarding

A checklist on Home until the store is live: profile, documents, payout method, first product or service, hours. Each item shows its status and the next action; rejected documents show the reviewer's message.

## Regions

A store belongs to one region and sells in its currency. Delivery zones, pickup points and working hours use region time zones. The seller sees only their region's payout methods and document requirements.

## Partner types

Seller is where every Ciuna partner joins and works. The type chosen at onboarding decides the tools:

| Partner | What they sell | Tools | Key rules |
| --- | --- | --- | --- |
| Food vendor | Prepared food | Orders with SLA, dishes with options, delivery or pickup, hours | Accept timer; prep-time estimate; stock toggle |
| Mart vendor | Groceries and products | Orders, products with stock, CSV import | Stock count; substitutions; pickup points |
| Expert | Time and expertise | Bookings, services, availability, client messages | Time zones on both sides; free cancellation window; join link |

All three share onboarding, review, earnings, payouts, reviews and messages. See `SellerOnboarding`, `SellerCatalog`, `SellerExperts`, `SellerMoney` and the coverage map in `guides/70-coverage.md`.

## Responsive web

| Breakpoint | Shell | Layout |
| --- | --- | --- |
| Mobile web, under 768px | Top bar and bottom nav of five (More for the rest) | One pane; lists open full-screen detail; forms use a sticky save bar |
| Tablet, 768–1023px | 72px icon rail, top bar | Two panes: master list and detail; editors slide over from the right |
| Desktop, 1024px and up | 248px sidebar, top bar, ⌘K | Boards and tables with a persistent side panel; max content width 1440px |

Web-specific behaviour: browser back works everywhere and every screen has a URL; no native chrome (no status bar, no home indicator, no haptics); keyboard shortcuts on desktop (`j` and `k` through rows, `Enter` to open, `Esc` to close a panel); installable PWA with a web push for new orders (and an audible alert while the tab is open); safe for 200% zoom. Cards in this system show Seller in a browser frame at each breakpoint (`SellerResponsive*`) and as mobile web (`Seller*`).

## Partner flow (one path, seven steps)

Each step has exactly one card, so there is no overlap between them.

| Step | What happens | Card |
| --- | --- | --- |
| 1 | Register: name, email, phone, password; sign in with a code | `SellerAuth` |
| 2 | **What you offer**: where you operate and language, then Restaurant or café, Shop or supplier, or Expert | `SellerOnboarding` (first screen) |
| 3 | **Account form** for the chosen type: name customers see, registered country, operating country, languages | `SellerPartnerAccount` |
| 4 | **Setup checklist** for that type, with status and feedback per item | `SellerOnboarding` (checklist screens) |
| 5 | **Verification**: business or personal details and documents, then submit | `SellerPartnerVerification` |
| 6 | **Profile and first listing**: store profile, hours, pickup and service cities, products or credentials and a first service | `SellerPartnerProfile`, `SellerSetup`, `SellerCatalog` |
| 7 | **Review and go live**: Office reviews (`OfficeReview`), the partner gets the result, the store goes live | `OfficeReview`, `SellerMobile` |

A person invited to an existing store skips steps 2 to 6 and accepts the invite.
