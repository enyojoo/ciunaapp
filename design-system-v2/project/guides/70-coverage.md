# Coverage: what is designed, specified, or still to do

Honest inventory against the real routes in `mobile/app`, `seller/app` and `office/app`. **Drawn** = a card in this system. **Specified** = rules in a guide or component README but no card yet. **To do** = neither.

## Customer app (Expo)

Every customer-app route now has a card.

| Screen or flow | Route | Card |
| --- | --- | --- |
| Home | `(app)/hub/index` | `MobileHome` |
| Food and Mart home (two columns), filters, scoped by city | `(app)/hub/[slug]`, `food`, `mart` | `MobileCatalog` |
| City and community selection, empty state | `components/location-picker`, `community-picker` | `MobileLocation`, `LocationPill` |
| Checkout fulfilment: delivery, pickup, delivery request | `components/marketplace-checkout`, `fulfilment-picker`, `delivery-request-form`, `pickup-section` | `MobileFulfilment` |
| After paying: pickup code, delivery request, arranged carrier | `orders/[id]`, `pickup-code-card`, `delivery-request-card` | `MobileOrderDelivery` |
| Mart order after paying: packing with items, ready for pickup, delivered with Buy again, chat on the order | `orders/[id]` (Mart line), `orders/[id]/chat` | `MobileMartOrder` |
| Storefronts (Food rows, Mart grid), product | `hub/[slug]/v|p` | `MobileMarket` |
| Pay step for Food, Mart and Experts: online only (provider sheet on store builds, inline form on web), confirming, did not go through | `components/marketplace-pay-step`, `yookassa-checkout-widget` | `MobilePay`, `MobilePayOnline` |
| Online payment form, SBP QR panel | `components/sbp-payment-panel`, `checkout-pay-rails` | `MobilePayOnline` |
| Reviews: prompt, sheet, edit window, locked | `components/review-sheet` | `MobileReview` |
| Help with an order: cancel, report a problem (proposal) | `orders/[id]` | `MobileOrderHelp` |
| Push, email and receipt PDF | `api` renderers | `Documents` |
| Cart (sheet, notices, empty) | `hub/[slug]/cart` | `MobileCart` |
| Checkout, success | `hub/[slug]/checkout` | `MobileCheckout` |
| Category and listing pages | `hub/[slug]/c|stores|products`, `experts/c` | `MobileBrowse` |
| Send (amount, recipient, review, pay) | `send` | `MobileSend` |
| Experts directory, profile, booking | `experts/*` | `MobileExperts` |
| Expert service page | `experts/s/[serviceId]` | `MobileExpertService` |
| Activity, order detail, transfer detail | `(app)/activities`, `orders/[id]` | `MobileActivity` |
| Search | `search` | `MobileSearch` |
| Inbox, chat, notifications | `notifications`, `orders/[id]/chat` | `MobileInbox` |
| Support (home, new request, thread) | `support/*` | `MobileSupport` |
| Verification (document, capture, result) | `verification/*` | `MobileVerify` |
| Recipients, recipient form, Limits | `recipients/*`, `limits` | `MobileMoney` |
| Favourites, Referrals, Profile | `favourites`, `referrals`, `profile` | `MobileRewards` |
| Security, PIN setup, Delete account | `security`, `pin-setup`, `delete-account` | `MobileSecurity` |
| Account, PIN entry | `(app)/more`, `pin` | `MobileAccount` |
| Onboarding, sign in, create account | `auth/login`, `auth/register` | `MobileAuth` |
| Auth on tablet, laptop, desktop | `auth/*` at 768px and up | `MobileAuthWide` |
| Forgot and reset password | `auth/forgot-password` | `MobileSignup` |
| Receipt, payment failed, expired, offline | `receipt/*`, `pay/[id]` | `MobileStates` |
| Legal | `legal` | `MobileBrowse` |

Still to refine in this area: the Expo web layouts at 768px and wider (sidebar, centred sheets) and a Russian-language pass on every card.

## Seller (website: mobile web, tablet, desktop)

Seller is a responsive website. Phone-width cards use a browser frame (mobile web); `SellerResponsive*` cards show the same page at all three breakpoints.

| Screen or flow | Route | Card |
| --- | --- | --- |
| Home, orders list, order detail | `page`, `orders` | `SellerMobile` |
| Orders at mobile, tablet, desktop | `orders` | `SellerResponsiveOrders`, `SellerDesktop` |
| Login, two-step code, partner registration | `(auth)/*` | `SellerAuth` |
| Partner type choice and onboarding checklists | `onboarding`, `setup` | `SellerOnboarding` |
| Account form per partner type (Food, Mart, Expert) | `onboarding` | `SellerPartnerAccount` |
| Verification: business or personal details and documents | `setup` | `SellerPartnerVerification` |
| Store profile with communities; expert credentials and first service | `profile`, `expert/*` | `SellerPartnerProfile` |
| Catalog list, editor, CSV import | `catalog` | `SellerCatalog`, `SellerResponsiveCatalog`, `SellerDesktopCatalog` |
| Services, availability, booking request | `services`, `availability`, `bookings` | `SellerExperts`, `SellerResponsiveBookings` |
| Messages and saved replies | `messages` | `SellerMessages` |
| Store and expert profile, public preview | `profile` | `SellerProfile` |
| Opening hours, delivery zones, pickup points | `setup` | `SellerSetup` |
| Arrange delivery, carrier guide, pickup handover | fulfilment | `SellerFulfilment` |
| More menu, notifications, payout methods | `more`, `settings` | `SellerSettings` |
| Accept and reject an order | `orders/[id]` | `SellerOrderActions` |
| Loading, empty, error, no access | all pages | `SellerStates` |
| Team and roles | `settings` | `SellerTeam` |
| Earnings, payout request, reviews with reply | `earnings`, `reviews` | `SellerMoney`, `SellerDesktopEarnings` |
| Statement, earning detail, export | `earnings` | `SellerStatement` |

Every Seller route now has a card. Customer app on Expo web: `AppResponsive` (Home at tablet and Food at desktop); other customer screens at web width still follow the same rules (sidebar, centred dialogs) but are not drawn one by one.

## Office (desktop web)

Office is desktop-first and dense; it needs a laptop screen (1280px) and works down to tablet width with the sidebar collapsed to a rail. Phones are not supported. Every card shows the shell: grouped sidebar, ⌘K, region switcher and the signed-in person.

| Screen or flow | Route | Card |
| --- | --- | --- |
| Shell, queue with age, owner, SLA, split review | `merchants`, `kyb`, `catalog-review` | `OfficeReview` |
| Dashboard and analytics | `dashboard`, `analytics` | `OfficeDashboard` |
| Transactions and panel | `transactions` | `OfficeTransactions` |
| Transfer detail and actions | `transactions/[id]` | `OfficeTransfer` |
| Rates, fees, limits, approval | `rates`, `fees`, `limits`, `finance` | `OfficeRatesFees` |
| Users and profile | `users`, `deletions` | `OfficeUsers` |
| KYC review | `kyc` | `OfficeKyc` |
| Orders, bookings, disputes | `orders`, `bookings` | `OfficeOrders` |
| Listing review | `products`, `food`, `mart`, `experts`, `marketplace`, `catalog-review` | `OfficeMarketplace` |
| Hub services per region | `settings` | `OfficeHubServices` |
| Roles and region scope | `settings` | `OfficeRoles` |
| Compliance alerts and cases | `compliance` | `OfficeCompliance` |
| Audit log | `audit` | `OfficeAudit` |
| Support inbox | `support` | `OfficeSupport` |
| Reviews moderation, referrals | `reviews`, `referrals` | `OfficeModeration` |
| Login, two-step code, role | `auth` | `OfficeAuth` |
| Payment methods | `settings` | `OfficePaymentMethods` |
| Merchant payouts run | `finance/payouts`, `finance/merchants` | `OfficePayouts` |
| Merchants list and record | `merchants`, `merchants/[id]` | `OfficeMerchants` |
| Experts: profiles, services, bookings | `experts/*` | `OfficeExperts` |
| Office limits, referrals config | `limits`, `referrals` | `OfficeLimits`, `OfficeReferrals` |
| Brand: app icon, splash, illustrations, tile artwork | | `BrandAssets` |
| Russian, French long text, large text | | `MobileRussian`, `MobileLongText`, `MobileLargeText` |
| Send on desktop, Activity on tablet | | `AppResponsiveMore` |
| Region packs | `settings` | `Regions` |

Not designed on purpose: **Assistant** (off in Office this pass), **Payment methods** settings (follows the Hub services pattern: table, panel, toggle per region) and the payouts run screen (follows Transactions). Say if either should get a card.

## Next batches

1. **Customer:** done. Next is the web-width layouts.
2. **Seller:** done. Next is document and settings detail screens such as document upload and language.
3. **Office:** done, except Payment methods settings and the payouts run, which follow existing patterns.

Each batch ships as new cards, so this table is the checklist.
