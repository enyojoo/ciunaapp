# Ciuna Design System

> The design system for every Ciuna surface: the **customer app** (Expo: iPhone, Android and web from one codebase), **Ciuna Seller** (stores and experts), **Ciuna Office** (operations), and documents (receipts, email). Version 2.
>
> It follows the structure of the Easner Design System (tokens, a React reference bundle `window.Ciuna`, a README and a preview per component, guides, an implementation plan) and builds on Ciuna v1 in `design-system/`. Where v2 and v1 differ, v2 is the direction and the table under **What changes from v1** says exactly what.
>
> - **Start here, then** `guides/`: platforms, the mobile app (with the screen-by-screen audit), Seller, Office, regions, implementation plan.
> - **Components:** `components/<Name>/README.md` is the spec; `preview.html` beside it is the picture. Screens are cards too (`MobileHome`, `MobileCatalog`, `MobileSend`, `MobileMarket`, `MobileCheckout`, `MobileExperts`, `MobileExpertService`, `MobileActivity`, `MobileAccount`, `MobileAuth`, `SellerMobile`, `SellerDesktop`, `SellerOnboarding`, `SellerCatalog`, `SellerExperts`, `SellerMoney`, `OfficeReview`, `Regions`). `guides/70-coverage.md` lists every route and whether it is drawn yet.
> - **Ready to build:** `guides/95-decisions.md` (every open question answered), `guides/100-handoff.md` (token migration, component-to-code map, backend needs), `guides/60-implementation-plan.md` (the PR order), `guides/95-localisation.md` and `guides/96-accessibility.md`.
> - **Reference implementation:** `components/bundle.js`, `bundle.css`, `index.d.ts` (`window.Ciuna`). Production code lives in `mobile/`, `seller/`, `office/` and `packages/`.

Ciuna is a **super app for people living abroad**. It starts in Russia, where people from Africa, Asia, Latin America and Central Asia live, work and study, and it is built so the next country is data and translation, not a redesign. One account does four jobs: **Food** and **Mart** (order from stores), **Send** (money home) and **Experts** (book a person). It should feel modern, warm and quick: a market you trust with your money.

## Principles

1. **Warm neutrals carry the surface. Orange signals the one action.** A warm canvas, white plates, ink text. Orange is the primary button, the active tab, focus. Never a page fill, a card fill or a selected-chip fill.
2. **Selected is ink.** Chips, segments, filters and the selected payment method turn ink with a white label. The screen keeps exactly one orange thing: what you came to do.
3. **Each service line has a tint, not a colour scheme.** Food (apricot), Mart (leaf), Send (sky), Experts (violet) give wayfinding on tiles, tags and maps. They never colour buttons or text on white.
4. **Money is the hero, and it speaks the viewer's language.** Display numerals, tabular figures, the currency always visible, and `12 500 ₽` in Russian but `₽12,500` in English. One component (`Amount`) in every product.
5. **Sheets for choices, lists for data, cards for objects.** Region, language, currency, recipient, address, payment method and filters open in a bottom sheet. Settings and details are inset grouped lists. Only a store, a product or an expert is a card.
6. **One status vocabulary.** Green is done, amber is on its way, red is wrong, grey is inactive. Orange is never a status. A status always has a word.
7. **Instant by default.** Open with cached data; skeleton only on a true first load; every tap answers in 120ms. **No "Loading…" text anywhere:** waiting is shown as a skeleton in the shape of the content, or a spinner inside a button.
8. **Region packs, not forks.** Currency, languages, phone and address formats, pay-in methods, ID documents, time zone, service lines and legal text come from the active region. Components never hardcode Russia.
9. **Accessible without exceptions.** Text AA in every pair, controls and focus 3:1, 48px targets, nothing by colour alone, works at 200% text size and 40% longer strings.
10. **No provider names** on customer or seller surfaces. Office is the only place providers are named.

## What changes from v1

| Area | v1 (today) | v2 |
| --- | --- | --- |
| Canvas | `#FAFAF8` paper | `canvas` `#F6F4EF`, warmer, so white plates lift without borders |
| Selected state | orange fill on chips, hearts, tiles, cart icon | ink fill; orange only for the primary action |
| Surfaces | every block a bordered white card | inset grouped lists; cards only for objects; `shadow-raised` instead of borders |
| Hero moments | orange billboard or none | one `hero` ink surface per screen (Send total, order status, slider slide), orange used as the accent on it |
| Wayfinding | all four tiles identical orange-on-white | per-line tints on tiles and tags |
| Type | Geist on web, system on native | **Onest** everywhere (Latin and Cyrillic drawn together), system fallback; money in tabular figures |
| Money format | one format for all languages | locale-aware: `12 500 ₽` (ru/kk/uz), `₽12,500` (en) |
| Tab bar | Home, Activities, More | **Home, Activity, Inbox, Account** (one name per thing) |
| Choices | inline lists, dropdowns | bottom sheets everywhere |
| Countries | Russia hardcoded in copy and rails | Region packs; region chip and sheet in Account and onboarding |
| Disabled CTA | faded orange | neutral fill with a reason above the bar |
| Seller and Office | functional, web-like | phone-first Seller (actions before numbers), split-review Office with ⌘K, claims and SLA |

## Appearance

One appearance: light. No dark mode and no `prefers-color-scheme` styles in any product.

## Content fundamentals

- **Voice:** plain, calm, specific, warm. Say what happens to the money and when. Write for someone who may be reading in their third language: short sentences, no idioms, no slang.
- **Casing:** sentence case for titles, buttons, tabs and chips: "Continue", "Pay ₽1,490". Product names keep capitals: Ciuna, Ciuna Seller, Send, Food, Mart, Experts.
- **Person:** "you"; the product speaks as the system. "You send", "They get".
- **Buttons name the action, with the amount when money moves:** "Pay ₽50,250", "Accept order", "Book · from ₽1,500". Never "OK" or "Submit".
- **Confirmations ask a direct question:** "Reject this order?"
- **Errors say what to fix:** "Enter all 16 digits of the card number".
- **Translations:** every string exists in `ru` and `en` before a region ships, then `fr`, `es`, `zh`, `pt` and each region's language. Layouts survive 40% longer text (Russian and French run long). Names, addresses and listings accept any script. Never concatenate sentences from fragments; use whole-string keys with placeholders.
- **Russian first:** Russian copy is written by a native speaker, not translated from English. Prefer verbs ("Отправить", "Оплатить") over nouns on buttons; use "вы" in lower case in running text; no anglicisms where a plain word exists.
- **Dates and time:** "Dec 12" in lists, "Dec 12, 2026 · 2:14 PM" in details; in Russian "12 дек" and "12 декабря 2026, 14:14" in 24h. Always say the time zone on cut-offs ("до 18:00 МСК") and on bookings show the viewer's and the expert's.
- **Numbers:** one component. Whole amounts drop `.00` in lists; breakdowns always show cents; a currency with no minor unit never shows decimals; tabular figures; a true minus before the symbol; pickers name a currency by flag and code.
- **No emoji** in product UI. No exclamation marks on money states. No provider names on customer or seller surfaces, emails, push or errors.

## Colour

Every value is in `tokens.json` with its usage note; every text pair is checked.

- **Canvas and plates:** `canvas` behind `plate`s. Text is `ink`; secondary text `ink-2`; `ink-3` for icons and placeholders only. Pressed rows and neutral chips use `plate-quiet`.
- **Action:** `primary` fill with a white label (4.6:1); `primary-pressed` on press; `primary-text` for orange links and small orange text; `primary-tint` and `primary-border` for a selected row on branded surfaces. `brand` is the logo orange, for the logo and large decorative shapes only (white on it is 2.8:1).
- **Selected:** `ink` fill, white label (16:1).
- **Hero:** `hero` (`#171A22`) with `on-hero` text and `hero-accent` for the one number or link that matters. At most one hero per screen.
- **Service lines:** `line-<name>`, `line-<name>-text`, `line-<name>-solid`. Solid is for a small dot or a chart series, never a button. `move` and `home` are reserved for future lines.
- **Status:** `success`, `warning`, `destructive`, `neutral`, each with `-surface` and `-text`. Solid fills only for emphasis (a destructive confirm).
- **Refer:** teal, for the referral pill and reward amounts. Never a status.

## Type

**Onest** (Google Fonts, Latin and Cyrillic) on every surface, with the system font as fallback and for scripts Onest does not cover (Arabic, CJK use Noto in region packs). Scale (px size / line height / weight): money-hero 48/52 700, display 40/44, large-title 32/38, title 24/30, headline 20/26, list-title 16/22 600, body 16/24, body-sm 15/22, label 15/20 600, meta 13/18 500, caption 12/16 600. Office: title 22, body 14/20, table 13/18, head 12. Figures are tabular wherever money or quantities align.

## Shape, elevation, motion

- **Radius:** control 14, card and tile 20, sheet and hero 28, thumbnail 10, pill 999.
- **Elevation:** flat (grouped lists, no border), raised (object cards, soft shadow, no border), float (cart bar, sticky bar, toast), sheet. Borders only on Office tables and panels.
- **Targets:** 48px minimum; primary CTA 52px; tab bar 64px plus the home indicator.
- **Motion:** press scale .97 in 120ms; chips and toggles 160ms; sheets 240ms in, 180ms out; screen push 280ms; skeleton shimmer 1.2s; add-to-cart count bump; success check with a success haptic on pay and send. Everything respects reduced motion.
- **Haptics:** light on tap targets that change state, success on pay, send and booking, warning on a rejected payment.

## Iconography

24px grid, 1.75 stroke, round caps and joins, one set (`Icon`, drawn in Lucide style). Native may use SF Symbols for system affordances (back, share). Service-line glyphs (food, bag, send, expert) sit in a tinted 56px well on tiles. No emoji, no filled-and-outlined mixing except the active tab (stroke 2 in a `primary-tint` pill) and a filled star for ratings.

## Navigation

```
Home      Slider + 2-col service tiles from Office Hub Services
Activity  Needs action, then everything: Send, Food, Mart, Experts
Inbox     Order and booking chats, notifications, support
Account   Identity, verification, money, app (region and language), help
```

Tabs appear on the four root screens only. Flows (store, product, cart, checkout, send, booking) push over the tabs, with the primary action in a sticky bar. Auth and PIN sit outside the tab bar.

## Surfaces

| Surface | Shell | Notes |
| --- | --- | --- |
| Customer app (Expo) | Tab bar on phones; sidebar from tablet width on web | Canvas, plates, large titles, sheets. `guides/20-mobile-app.md` |
| Ciuna Seller | Bottom nav on phones; 248px sidebar from 768px | Actions before numbers; one task per screen on phones. `guides/30-seller.md` |
| Ciuna Office | Grouped sidebar, ⌘K, dense tables, split review | Keyboard-first, the only place providers are named. `guides/40-office.md` |
| Documents | White page, logo top-left | Receipts, invoices, email |

Do not mix languages: no dense Office tables in the customer app; no giant tiles in Office.

## Accessibility

Text meets AA in every pair listed in `tokens.json`; control edges, focus rings and icons 3:1. Focus ring is `focus` 2px with a 2px offset. Targets 48px. Status is a word and an icon. Screens work at 200% text size; truncation is a last resort, wrapping first. Every image has alt text or is marked decorative; every icon button has a label.
