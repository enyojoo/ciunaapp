# Implementation plan

Each phase is one or more PRs. A PR updates the matching card README first, then the code, then attaches before and after screenshots (iOS, Android, Expo web at 390px and 1280px) in **Russian and English**, with loading, empty, error and success states. A phase is done when light-mode screenshots exist, Russian and French strings fit, `tsc` and lint pass, and `npm run design:check` is green. Decisions are in `95-decisions.md`; the code map is in `100-handoff.md`.

## Phase 0: foundations (no visible redesign)
1. **Tokens:** apply `handoff/tokens.v2.draft.json`, run `design:sync`, fix any fallout. *Shows:* diff of generated files, contrast pairs green.
2. **Font:** Onest in Expo (`expo-font`), Seller and Office; system fallback. *Shows:* Cyrillic and Latin on Home.
3. **Kit:** Button, Chip, StatusBadge, Amount (locale-aware), Group and ListRow, Sheet, StickyBar, Skeleton (no loading text), EmptyState, Toast, Header in `mobile/components/ui`. *Shows:* the gallery screen (`app/dev/gallery.tsx`) with every state.
4. **Quick wins:** the eight bugs in `guides/20-mobile-app.md`.

## Phase 1: chrome, regions, location
5. **Tabs and headers:** Home, Activity, Inbox, Account; native large titles; tabs only on roots; sheets for choices.
6. **Inbox screen** (chats and notifications) and its endpoint.
7. **Region pack:** `useRegion()`, region sheet in Account and onboarding, per-region Hub services in Office.
8. **Service cities:** store and expert model, Seller `SellerSetup` city picker, location sheet source.

## Phase 2: money and orders
9. **Send:** amount screen with Recipient row and sheet, review and pay, no progress bar.
10. **Cart sheet and checkout:** Pickup and Delivery request only; `MobileFulfilment` fields; success and order detail with the status hero and `MobileOrderDelivery` states.
11. **Pay step:** online only for Food, Mart and Experts (provider sheet or inline form, confirming state); SBP stays in Send.
12. **Activity:** needs-action group, row titles, status text; reviews; Report a problem; Cancel with the API change.
13. **Documents:** push, email and receipt PDF with the logo.

## Phase 3: discovery
14. **Food and Mart:** two-column homes, storefronts, filters, search.
15. **Experts:** directory, profile, booking with time zones.
16. **Account:** verification path, security, recipients, limits, referrals.

## Phase 4: Seller
17. **Responsive shell** (mobile web, tablet rail, desktop sidebar) and the needs-you-now Home.
18. **Partner flow:** register, what you offer, account form, checklist, verification, profile, review.
19. **Orders, catalog, bookings, earnings, setup, fulfilment, messages, settings, team.**
20. **Page states** (loading, empty, error, no access).

## Phase 5: Office
21. **Shell:** grouped sidebar, ⌘K, region switcher.
22. **Queues and split review:** merchants, listings, KYC, compliance.
23. **Money ops:** transactions, transfer detail, rates, fees, limits, payment methods, payouts.
24. **People and content:** users, orders, support, moderation, referrals, audit, roles.

## Phase 6: first new region
25. Fill the Kazakhstan pack, run the launch checklist in `50-regions.md`, translate, and ship Send first.

## Quality gates (every phase)
Russian written natively; long-text check in French; 200% text; VoiceOver and TalkBack on the money flows; reduced motion; keyboard on Seller and Office; no provider names outside Office.
