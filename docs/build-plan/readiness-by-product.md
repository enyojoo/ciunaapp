# Readiness by product and next plan (2026-12-07)

Status as of commit `7200ff7f` on main. No staging: everything deploys from `main` to the live database.

## Readiness by product

| Product | State | What is left |
|---|---|---|
| Send (SBP RUB→USDT, Bitbanker) | Code complete, sandbox only | Sandbox tests (amount ranges, cancel-then-pay, a deliberately rejected KYC), IP whitelist, contract and production keys |
| Marketplace (Food, Mart) | Working; checkout bugs fixed | Run SQL file 25 and `verify-summary.sql`; decide pilot stores, pickup refund policy, seller payout timing on delivery requests |
| Expert bookings | Working | Real experts to onboard |
| Seller app | Working | Real store setup, communities and categories |
| Office | Redesigned (top navigation) | Staff walkthrough |
| Native apps | Not shipped | `npx eas-cli init`, EAS builds, store listings |

## Communities and categories

- SQL files 17, 18 and 20 are applied; data exists for Food (Mama T's Kitchen is Nigerian) and for categories.
- The Community filter is hidden unless a store serves a community. No Mart store has one yet.
- Optional: [store-communities-demo.sql](../../supabase/deploy/store-communities-demo.sql) sets the two demo Mart stores. Real stores set their own in Seller or Office.
- If the app still looks empty, redeploy the Expo web build.

## Bitbanker identity verification

- Done: web opens the partner page in a window (no iframe; Bitbanker will not allow framing), native uses a WebView with camera permissions, Send is blocked for unverified users.
- Added in `7200ff7f`: translated rejection reasons and a "Start again" state (`api/lib/bitbanker/kyc-reasons.ts`).
- Not verified: the exact field Bitbanker uses for rejection codes. Confirm with one rejected sandbox check; unknown codes fall back to a generic message.
- Needs a new EAS build: native camera and microphone permissions.

## Single next plan

1. Push main (done), run SQL file 25 and `verify-summary.sql`, optionally run the demo communities SQL, redeploy the Expo web build, remove the Vercel env records that are now defaults in code.
2. Bitbanker sandbox pass, including a rejected KYC check.
3. EAS builds, to test camera permissions and the native verification screen on a device.
4. Owner decisions: pilot stores, pickup refund policy, seller payout timing, Russian carrier guides.

## Go-live wiring checklist

Build the product in the repo first. Run production SQL and remove demo data only after that code is ready. EAS builds and the Expo web redeploy are last.

1. Docs match the code: Food, Mart, and Experts check out when Office has the hub service line enabled. `MARKETPLACE_CHECKOUT_LINES` is not a switch. Send is available after Bitbanker KYC. Do not set `CIUNA_SEND_VERIFICATION_GATE=off` in production.
2. Code: Office can edit store communities; hub catalog writes are audited; maintenance mode blocks new checkout, Send, and payout requests.
3. Local quality: `design:check`, `design:hex`, merchant tests, seller and office smoke.
4. Owner, after the code is merged: backup, SQL through file 25, `verify-summary.sql`, `demo-data-remove.sql`, marketplace cron, hub lines enabled, real categories and communities.
5. Then live Bitbanker and YooKassa checks, then EAS and `app.ciuna.com`.

Incident stop for checkout: turn the Office hub service line off, or turn on maintenance mode.
