# Mobile app: audit and redesign

Based on the Oct 17, 2026 baseline screenshots in `docs/mobile-redesign/baseline/` and the current code in `mobile/`. The product structure is right (four service lines, one activity list, Account). What holds the app back is presentation: one white bordered card everywhere, one orange pill for everything, web-style headers, inline pickers, flat type. The design fixes the system once, then gives each flow a native layout. Every row below has a card in this system.

**Fixed decision:** Home keeps the **hero slider and the 2-column icon tiles** (heading and one line of subtext, driven by Office Hub Services). The design polishes them (tints, header, skeleton, no row gap) and adds nothing personal to Home.

## System-level problems and the fix

| # | Problem today | Fix | See |
| --- | --- | --- | --- |
| S1 | 88pt web-style header on every stack screen | Native stack header, large titles on roots, transparent over media | `MobileMarket`, `MobileActivity` |
| S2 | Tab bar visible inside cart, checkout, product | Tabs only on the four roots; flows push over them | `MobileCheckout` |
| S3 | Orange on chips, hearts, tiles, cart icon | One orange action per screen; selected = ink | `Chip`, `Button` |
| S4 | Flat, oversized type (17–20pt everywhere) | Scale: title 24, list-title 16/600, body 15–16, meta 13, money-hero 48 | tokens `type` |
| S5 | Cards inside cards | Inset grouped lists; cards only for stores, products, experts | `ListRow`, `Cards` |
| S6 | "No image" text, orange gradient covers, orange letter squares | Designed fallbacks: service-line tint with glyph, monogram avatars | `Media`, `Avatar` |
| S7 | Pickers as inline button lists or dropdowns | Bottom sheets for every choice | `Sheet` |
| S8 | Disabled CTA is faded orange with white label | Neutral fill + reason above the bar | `Button`, `StickyBar` |
| S9 | Nothing moves | Press scale, haptics, add-to-cart bump, skeleton cross-fade, success check | tokens `duration` |
| S10 | Lists are not native | FlashList, pull to refresh, swipe actions | guide 10 |
| S11 | Naming drift ("More" under Account, Transfer vs Send, Activities vs Transactions) | Home · Activity · Inbox · Account; "Send" everywhere | README |
| S12 | One country baked in | Region packs, locale-aware money, region sheet | `Regions`, `Amount` |

## Screen by screen

### Home (`MobileHome`)
Header: logo, search, Refer pill (teal), avatar. Hero slider on the `hero` surface. Two-column tiles from Office with line tints; a planned line appears as a dashed "Soon" tile only if Office enables it for the region. Fix the empty gap between tile rows (tiles flow with content, 148px min). Skeleton on first load only. Active orders show as a count on the Activity tab.

### Food and Mart (`MobileCatalog`, `MobileMarket`)
Large title, search, the **community pill** and **city pill** (not an address) in the header, then a **two-column grid**: compact store cards for Food (image, time chip, heart, rating and a line such as Pickup or Delivery on request), product cards for Mart (price first, quick add). Filters in a sheet. Address, delivery area and time are chosen per store at checkout. See `guides/80-locations.md`. Storefront: transparent header over a full-bleed cover, name and meta, sticky categories, **menu rows** (title, two lines, price, thumbnail with +), a floating cart bar (`2 items · View cart · ₽1,080`). Product opens as a sheet with a sticky **Add · ₽1,080** (the stepper already shows the quantity). Mart keeps a full product page with a gallery and the same sticky bar. Product cards show **price first**.

### Cart and checkout (`MobileCheckout`)
Cart is a sheet over the store: 56px thumbnails, steppers, totals that never clip, one summary row. Checkout is **Details** then pay: two ways to get it (Pickup is free and shows its hours; a Delivery request has no price, the cost is arranged with the seller), the chosen way's fields (`MobileFulfilment`), contact, a summary and a sticky **Pay ₽1,340**. Success: animated check, haptic, timeline, Chat and Track.

### Send (`MobileSend`)
Amounts typed on the canvas in display size with currency pills; a rate line with a hold timer; a breakdown and "Arrives today, by 18:00", with the **Recipient** row under it on the same screen (tapping it opens a sheet, recents first); then **review** on the hero surface as the last step; pay methods for the pay currency (SBP, card, bank transfer in Russia). Same fee numbers as the website. There is no progress bar; the header title and the button label say where you are.

### Experts (`MobileExperts`)
Directory: categories, people cards, services as rows with the next free slot. Profile: centred hero, stat strip, full language names, services, reviews, sticky **Book · from ₽1,500**. Booking: first free day pre-selected, busy days dimmed, both time zones on one line.

### Activity and order detail (`MobileActivity`)
Large title and search; **Needs action** pinned (awaiting payment with countdown); rows titled by who and what ("To Ada Obi", "Samarkand Kitchen"), amount right, status as coloured text. Order detail: status hero with one action, vendor row with chat, collapsed timeline, summary, reference last. Drop the USD "Total spent" card while rows are in RUB.

### Account and verification (`MobileAccount`)
Titled **Account**. Identity header with a Verified or Not verified badge, a nudge card, grouped lists (Money, App, Help). Verification is one guided path with progress ("Step 1 of 3 · Document"). PIN is a full-screen keypad outside the tabs with a biometric key.

### Onboarding and sign-in (`MobileAuth`)
Region and language first (detected, confirmable), then sign in or create an account with email and password (Apple or Google as shortcuts), then a 6-digit code from the email. No phone sign-in. App lock is optional and off by default.

## Bugs to fix before any redesign

1. Home tile row gap. 2. Cart line totals clipped. 3. Activity rows titled "Ciuna · 1". 4. Activity total in USD while rows are RUB. 5. Account tab screen titled "More". 6. Slots struck through but styled as enabled. 7. Tab bar under the cart and checkout CTA. 8. Order says awaiting payment and "Payment deadline passed" at once.

## States every list and flow must design

First-load skeleton, empty (glyph + one sentence + one action), error with retry, offline with cached data and a quiet banner, and for money flows: pending, failed (what to do next), and expired.
