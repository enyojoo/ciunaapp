# Ciuna coverage audit (read-only)

Based on code read in the working tree. Layout not judged (other agents are editing). "Uncertain" = not provable from the repo. Nothing was run.

## 1. Seller by merchant type

How type is decided: `merchants.type` is only `store` or `expert`; Food vs Mart is `service_line` from the vendor row (`api/app/api/merchant/me/route.ts:17-21`, `seller/app/onboarding/page.tsx:20-21`). Nav: `seller/components/shell/nav.ts`. The only Food/Mart branches in seller code: categories and aisles (`components/catalog/shared.ts`, `csv.ts:52`, `product-form.tsx:86-87,214`), "Dish" vs "Product" labels (`catalog/page.tsx:70`, `registry.tsx:44`), "Preparing" vs "Packing" (`orders/page.tsx:94`), and the onboarding tile.

Design cards: the shell sample in the Seller cards is "Samarkand Kitchen" (a food store) with a sidebar holding both Catalog and Bookings, which no real merchant type gets (`SellerDesktop/preview.html:20` vs `nav.ts`). No card shows a Mart store's working screens; Mart appears only in onboarding, account, profile and verification.

| Page / flow | Food store | Mart store | Expert | Difference in code | Card shows type | Needed but missing |
|---|---|---|---|---|---|---|
| Login, register, forgot | same | same | same | none | SellerAuth, neutral | - |
| Onboarding (type, account) | Restaurant tile | Shop tile | Expert tile | `onboarding/page.tsx:20-21,62` | all three (SellerOnboarding, SellerPartnerAccount) | - |
| Verification | tier docs | identical to Food | person docs | KYB keyed by country + type + tier, type=`store` (`api/.../merchants/[id]/route.ts` resolveKybProfile) | text for all; sample is food | Separate Food requirements (food-safety certificate) from Mart. `SellerOnboarding` README promises different sets |
| Home | needs-you, orders, net, low stock | same | bookings instead of orders | `(shell)/page.tsx:19,86` | SellerMobile (kitchen, with a booking line) | Mart: restock list action |
| Orders list / detail | New, Preparing, Ready | "Packing" | n/a | `orders/page.tsx:94` | Food only | Food: change prep time on accept, mark item unavailable. Mart: partial fulfilment, substitutions, pick list |
| Accept / reject | yes | yes | accept or decline booking | `orders/[id]/actions/route.ts:49-53` | Food (SellerOrderActions) | Cancel after accept, for any type (DB raises CONTACT_SUPPORT) |
| Delivery, pickup handover | yes | yes | n/a | `settings only:"store"`; `orders/arrange-delivery.tsx`, `handover-sheet.tsx` | Food (SellerFulfilment) | - |
| Digital item fulfil | field appears if mode=digital | same | n/a | `order-actions.tsx:21,43` | none | Stock of codes, auto-delivery |
| Pay-from / customer-entered amount items | cannot create | cannot create | n/a | `api/lib/merchant/products.ts` forces `pricing_type:"fixed"`; customer app supports `user_input` | none | Seller form for amount-entry items and buyer input fields (`form_schema` preserved, never edited). Office-only today |
| Catalog list, editor | dishes, Meals/Snacks/Drinks/Other | Groceries/Household/Electronics/Other | n/a (Services instead) | `csv.ts:52`, `registry.tsx:44` | Food only (SellerCatalog*) | Food: options/modifiers, allergens, per-dish hours. Mart: variants, unit/weight, SKU/barcode, bulk stock update |
| CSV import / export | yes | yes | n/a | `catalog/bulk-import.tsx:31-35` | Food only | Mart sample rows (template is "Chicken wrap", `csv.ts:58`); SKU-based update |
| Services, service form | n/a | n/a | yes, fixed or hourly | `components/expert/service-form.tsx` | SellerExperts | Quote-priced requests: customer "Ask for a quote" goes to Ciuna support, not the expert (`mobile/app/experts/s/[serviceId].tsx:183`) |
| Availability, time off | n/a (store hours) | n/a | yes | `settings only:"expert"` | SellerExperts | - |
| Bookings, booking detail | n/a | n/a | yes, meeting link | `components/expert/booking-detail.tsx` | SellerResponsiveBookings | Reschedule, cancel after accept, client no-show |
| Messages | per order | per order | per booking | `messages/[orderId]/page.tsx:118` | Food + booking thread | Pre-purchase questions |
| Earnings, statement, payouts, methods | yes | yes | yes | none | SellerMoney, Statement, DesktopEarnings (food) | - |
| Reviews and reply | yes | yes | yes | none | SellerMoney | - |
| Profile / public preview | description, cities | same | headline, credentials | `settings/profile.tsx:66-111` | food and expert | Cuisine: cards promise it, no code found. Communities: customer filters by them, only Office sets them (`office-hub-vendors-view.tsx`) |
| Delivery and pickup setup | hours, points, zones, requests | same | n/a | `settings/fulfilment.tsx` | SellerSetup (food) | - |
| Team, security, notifications | yes | yes | yes | extra `delivery_unarranged` alert for stores | SellerTeam, Settings | - |
| Support | yes | yes | yes | none | none found specific to Seller | Seller support card |

### Mock mode (`seller/public/dev-mock.js`)
- Loads with `NEXT_PUBLIC_SELLER_MOCK=1`. Type comes from `?as=` else `localStorage["mock.type"]` else `store`. Also `?role=` and `?status=`.
- It can show **store (food)** or **expert** only. `service_line` is hard-coded `"food"` for any store, with food products and categories.
- It **cannot show a Mart store**. `?as=mart` would set `type:"mart"`, which `navFor` treats as expert (inferred from code, not run). A fix needs a separate `line` switch with Mart merchant, products, orders and KYB mock data.
- Expert mock returns zero bookings, so booking detail and accept cannot be reviewed.

## 2. Customer app: missing or incomplete

| Rank | Feature | State | Evidence |
|---|---|---|---|
| High | Unreviewed or rejected listings are buyable | hub APIs filter `status='live'` only, never `review_status` | `api/app/api/hub/products/route.ts:26`, `[id]/route.ts:15`; no `review_status` check in `lib/marketplace/service.ts` or any migration |
| High | Dispute / refund request after accept | only a support ticket with the order attached; no dispute state, no refund path | `components/marketplace-checkout.tsx:1290`; SQL `cancel` allows only awaiting_payment / awaiting_acceptance; `MobileOrderHelp` is marked "proposal" |
| High | Booking reschedule / cancel after confirm | none | no API route; same SQL rule |
| Med | Saved delivery addresses | none found; address is typed at checkout | `marketplace-checkout.tsx:757` |
| Med | Change email | read-only, "contact support", and Office has no email edit | `app/profile.tsx:214`; no admin route |
| Med | Ask an expert or store before buying / quote flow | quote goes to Ciuna support | `experts/s/[serviceId].tsx:183` |
| Med | Product options/variants | none, and no card ("not designed on purpose") | `design-system/guides/90-gaps-and-next.md` |
| Low | Promo codes | none in API or app | grep of api, mobile |
| Low | Data export for the account | no route found | `api/app/api/account` has delete only |

Screens/cards: routes map to cards per `70-coverage.md`. Not drawn: web width for most screens (stated there). I did not verify each card against its screen. Push for payment/order/chat/support/transfer exists (`lib/push-events.ts`).

## 3. Office control

V=view, A=approve, E=edit, S=suspend/disable. "-" = missing.

| Object | V | A | E | S | Where | Missing / risk |
|---|---|---|---|---|---|---|
| Customer accounts | Y | n/a | status only | Y | `office/app/users`; writes **directly from the browser** (`lib/office-data-store.ts:1221-1240`) | Audited API `admin/users/[id]/status` exists but is unused: no audit, role check depends on RLS (policies not in repo, uncertain whether the write even succeeds). No profile/email edit, no user's orders in one record |
| User verification flag | Y | Y | Y | - | same file `:1255` writes `users.kyc_status` directly | Same bypass; unused `admin/users/[id]/verification` |
| KYC submissions | Y | Y | - | reject | `app/kyc`, `admin/kyc` (audited) | No revoke reason flow after approval (uncertain) |
| Account deletions | Y | - | restore | - | `app/deletions`, `admin/account-deletions` | OK |
| Merchants | Y | Y | owner team, fee plan | suspend, reinstate | `merchants/[id]/decision`, `merchant-record.tsx` | Cannot edit merchant profile (by design) or remove/transfer members |
| Merchant documents, KYB rules | Y | Y | Y | - | `documents/[docId]`, `kyb-profiles` | No per-line (Food/Mart) rules |
| Food/Mart stores (vendors) | Y | via merchant | Y | unpublish, delete | `food|mart/vendors`, `admin/hub/vendors` | Legacy routes; publishing here can diverge from merchant status (uncertain) |
| Products | Y | approve/reject | Y | status, delete | `catalog-review`, `admin/listings`, `admin/hub/products` | **Reject does not unpublish** (`listings/[id]/decision` sets only review_status). Seller can set it live again |
| Expert profiles, credentials | Y | credentials | Y | unpublish/delete | `experts/profiles`, `admin/expert/profiles*` | - |
| Expert services | Y | **-** | Y | unpublish, delete | `admin/expert/services`, `.../profiles/[id]/services` | Seller services are saved `review_status:'pending'` and **no route can approve or reject them**; they are public if published |
| Marketplace bookings | Y | accept | status | cancel before accept | `marketplace/orders/[id]/actions` | `app/bookings` PATCH returns 409 for these and the UI ignores the error (`bookings/page.tsx:114-122`) |
| Legacy bookings | Y | Y | Y | Y | `admin/expert/bookings/[id]` | Not audited; no refund; raw user id shown |
| Orders | Y | accept, start, fulfill, payment proof | note, assign | cancel only before accept | `app/marketplace`, `marketplace/orders/[id]/actions` | **Cannot cancel or refund an accepted, in-progress or fulfilled order**; no partial refund; no ready/handover/arrange-delivery override |
| Order chat | - | - | - | - | no admin route reads `order_messages` | Cannot investigate abuse or disputes |
| Marketplace refunds | Y | records reference | - | - | SQL `refund` action | Money is returned by hand (no refund call in `lib/yookassa.ts`); only auto-created on cancel/duplicate |
| Transfers | Y | status, retry | - | - | `app/transactions`, `admin/transactions/[id]/*` | Refund is **record only** (route comment). Whether "retry" is picked up by anything: uncertain |
| Seller payouts, payout methods | Y | Y | - | reject/verify | `finance/payouts`, `admin/payouts/[id]`, `payout-methods/[id]/verify` | No per-merchant payout hold other than suspend (uncertain) |
| Fees, plans, hold/min settings | Y | n/a | Y | delete | `fees`, `admin/fee-rules|fee-plans|marketplace-settings` | No maker-checker although `OfficeRatesFees` card draws it |
| Rates, currencies | Y | n/a | Y | Y | Settings > Rates tab; direct browser writes (`office-data-store.ts:1299-1404`) | **Sidebar "Rates" links to `/rates`, which has no page** (`lib/office-nav.ts:64`; `office/app/rates` is empty). Writes bypass audited `admin/exchange-rates`, `currencies` |
| Receiving payment methods (bank details) | Y | n/a | Y | Y, delete | Settings > Payment methods, direct browser writes | **No audit, no second approval** on where customer money goes; anon-readable (`docs/security/document-handling-review.md`) |
| Send limits and plans | Y | n/a | Y | remove | `app/limits`, `admin/send-limits` (audited) | No per-user override or plan assignment; `lib/limits.ts:53` always Standard |
| Reviews | Y | n/a | - | hide/unhide | `app/reviews`, `admin/reviews/[id]` | Cannot hide only a seller reply |
| Support | Y | n/a | assign | resolve, reply | `app/support`, `admin/support/*` | Cannot act for the customer from the ticket |
| Assistant requests | Y | - | Y | - | `app/assistant` | Off per design |
| Home tiles (service lines) | Y | n/a | Y | enable/disable | Settings > Hub services, `admin/hub/service-lines` | - |
| Home slides | Y | n/a | Y | toggle | `app/home-slides`, direct `system_settings` upsert | No audit; RLS uncertain; no design card seen |
| Platform settings, maintenance, security | Y | n/a | Y | - | `app/settings`, direct upserts `:428,:521` | No audit |
| Promos / discounts | - | - | - | - | nothing | Not built |
| Referrals | Y | complete/cancel payout | programme settings | - | `app/referrals`, `admin/referral-payouts/*` | No per-user referral block |
| Pickup points, delivery requests | Y | n/a | add, edit | switch off | `merchants/[id]/pickup-points`, `delivery-requests` (audited) | - |
| Delivery zones | Y | n/a | partial (`admin/marketplace/catalog`) | partial | `components/hub/marketplace-catalog.tsx` | Full zone edit uncertain |
| Cities / regions | - | - | - | - | `RU_CITIES` hard-coded in `packages/shared/src/geo/ru-cities.ts` | Cannot add, pause or roll out a city |
| Categories, aisles, communities | - | - | communities per store | - | hard-coded (`csv.ts:52`, `product-main-categories.ts`) | No category management |
| Notifications / broadcast | - | - | seller carrier guides only | - | no broadcast route | Cannot announce outages or message a segment |
| Office team | Y | n/a | role | deactivate | `admin/admin-users*` (super admin) | No region scope, though `OfficeRoles` draws it (no region field seen) |
| Merchant team members | Y | - | - | - | merchant record | Cannot remove a compromised member |
| Audit log | Y | n/a | n/a | n/a | `app/audit` | Misses every direct browser write and legacy expert/booking routes |

## Ranking (safety of operating the business)
1. Review status never gates what customers can buy.
2. No cancel/refund/dispute path after acceptance.
3. Money and account controls written from the browser, without API permission check or audit.
4. Refunds are record-only / manual with no reconciliation.
5. Expert services cannot be approved or rejected.
6. Office cannot read order chat.
7. Booking status changes in Office fail silently; no reschedule.
8. Rates nav link is broken.
9. No maker-checker on rates, fees, limits, bank details (cards draw it).
10. Food and Mart share verification requirements.
11. Mart has no design coverage or mock.
12. Seller cannot create pay-from items; no variants/options.
