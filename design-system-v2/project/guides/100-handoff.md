# Build handoff

Everything needed to start building. The design is wide enough; the work is now in code. Nothing here has been applied to the app yet.

## 1. Tokens: v1 to v2

`handoff/tokens.v2.draft.json` is the v2 token set in the **v1 file format**, so `design-system/scripts/sync-tokens.mjs` can consume it and regenerate `packages/shared`, the CSS blocks and the Expo theme. All v1 keys are kept, so no consumer breaks; legacy `hero-orange*` keys stay until Home is migrated. All 31 contrast pairs pass, and the draft runs through the repo's own `sync-tokens.mjs` (checked in a temporary copy) and regenerates `tokens.generated.ts`, `tokens.generated.json` and `tokens.css` without errors.

**Changed values (15)**

| Token | v1 | v2 |
| --- | --- | --- |
| `primary-text` | `#C2410C` | `#B23C08` |
| `primary-tint` | `#FFF3E8` | `#FFF1E5` |
| `selected` | `#111827` | `#14161C` |
| `ink` | `#111827` | `#14161C` |
| `paper` | `#FAFAF8` | `#F6F4EF` |
| `muted` | `#52596B` | `#4A5060` |
| `hairline` | `#E8E4DC` | `#E7E3DA` |
| `success-surface` | `#ECFDF5` | `#E7F5EE` |
| `warning-surface` | `#FFFBEB` | `#FFF5DD` |
| `warning-text` | `#92400E` | `#8A4308` |
| `destructive-surface` | `#FEF2F2` | `#FDECEC` |
| `neutral-surface` | `#F3F4F6` | `#ECEAE4` |
| `neutral-text` | `#374151` | `#3A4152` |
| `fill` | `#F1EFEA` | `#EFECE5` |
| `refer-surface` | `#F0FDFA` | `#E1F4F1` |

**Shape and motion:** radius control 12→14, card 16→20, sheet 24→28, hero 20→28, new xs 6 and sm 10; motion press 120ms, fast 160ms, sheet 240ms, page 280ms, skeleton 1200ms; type adds `moneyHero` 48 and `moneyLg` 28; fonts become Onest; shadows add `raised`, `float` and `sheet`.

**Naming note:** the design cards call it `on-hero-2`; in the repo's file it is `on-hero-muted` so the generated camelCase name is clean.

**New tokens (24):** `hero`, `on-hero`, `on-hero-muted`, `hero-accent`, `hero-line`, `line-food`, `line-food-text`, `line-food-solid`, `line-mart`, `line-mart-text`, `line-mart-solid`, `line-send`, `line-send-text`, `line-send-solid`, `line-experts`, `line-experts-text`, `line-experts-solid`, `line-move`, `line-move-text`, `line-move-solid`, `line-home`, `line-home-text`, `line-home-solid`, `focus`.

**Steps:** copy the draft over `design-system/tokens.json`, run `npm run design:sync`, then `npm run design:check`; review the generated diff; map `colors.paper`→canvas, `surface`→plate (names stay in code; only values change).

## 2. Components: design to code

| Design card | Code today | Change |
| --- | --- | --- |
| Button, StickyBar | `mobile/components/ui/button.tsx`, `ui/sticky-action-bar.tsx` | disabled = neutral fill with reason; 52px CTA |
| Chip, Segmented | `mobile/components/directory-filters.tsx` and local chip styles | selected = ink |
| Sheet | `mobile/components/ui/sheet.tsx` | one decision per sheet; detents |
| ListRow, Group | `mobile/components/list-rows.tsx` | inset grouped lists |
| ServiceTile | `mobile/components/home/service-tile.tsx`, `tile.tsx` | line tints; fix the row gap |
| StoreCard, ProductCard | `mobile/components/store-item.tsx`, `product-card.tsx` | two-column compact cards; price first; add button 32px, 8px inset, `+N` |
| LocationPill, location sheet | `mobile/components/location-picker.tsx` | already a city sheet; add sections and service-city source |
| FulfilmentPicker, PickupPicker, DeliveryRequestForm | `fulfilment-picker.tsx`, `pickup-point-picker.tsx`, `delivery-request-form.tsx` | drop Own delivery row; unify the request form |
| PickupCodeCard, OrderTimeline | `pickup-code-card.tsx`, `order-timeline.tsx` | status hero on order detail |
| ReviewSheet | `review-sheet.tsx` | as is; align copy |
| Amount | `mobile/lib/money.ts` | locale-aware format |
| Tab bar | `mobile/app/(app)/_layout.tsx` | Home, Activity, Inbox, Account; new Inbox screen |
| Header | stack options per screen | large titles; transparent over media |
| Seller screens | `seller/app/(shell)/**`, `seller/components/**` | breakpoints, needs-you-now Home, partner flow |
| Office screens | `office/app/**` | split review, ⌘K, region switcher, queues with SLA |

## 3. Backend and data needs
- **Service cities** on stores and experts (list of region-pack city ids); the city filter reads them instead of delivery zones.
- **Inbox:** an endpoint merging chats and notifications with unread counts.
- **Cancel order** until the seller accepts, with automatic refund (Decision 6).
- **Phone sign-in:** the app signs in with email and password and Apple or Google today. The v2 sign-in is phone first with a one-time code, so it needs an SMS provider, phone auth on the identity service, and the region's phone mask. Email and password stay as the fallback, so nothing is lost for existing users.
- **Region pack API:** currency, locales, money format, phone and address masks, pay-in methods, documents, time zone, cities, service lines, legal.
- **Per-region Hub services** (Office), and Office-defined verification fields and documents per tier and country (already modelled).

## 4. Order of work
See `60-implementation-plan.md`: it lists the PRs in order with what each must show.

## 5. Open items for a human
See `95-decisions.md`, last section.
