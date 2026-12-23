# Owner steps

Things only the project owner can do: they need your accounts, your database login or a legal decision. Each step says what to do, how long it takes, and how to know it worked. They follow the order in `docs/build-plan/testing-readiness-plan.md`. Do them top to bottom; the first four unblock everything else.

Every command below runs in the Supabase SQL editor unless it says otherwise.

## 1. Back up production (B0, 5 minutes)

1. Supabase Dashboard, project `seeqjiebmrnolcyydewj`, Database, Backups. Click **Create backup** (or confirm today's scheduled backup finished).
2. Write the time next to the project ref in `docs/marketplace/release-gate-log.md`.
3. Optional but good: a schema-only dump from your machine, `pg_dump --schema-only --no-owner "$DATABASE_URL" > schema-before.sql`, kept outside the repo.

Done when a backup exists and its time is written down.

## 2. Run the two pending SQL files, then check (B1, B2, 10 minutes)

Production is missing files 17 and 18 from `supabase/deploy/RUN-ORDER.md`. The app works without them, but experts and products are not grouped by category until they run.

1. Open `supabase/deploy/expert-main-category.sql`, paste it into the SQL editor, run it.
2. Open `supabase/deploy/product-main-category.sql`, paste, run.
3. Open `supabase/deploy/verify-all.sql`, paste, run. **No row may show `ok = false`.** If one does, it names the file that did not finish: run that file again.
4. Run the second query at the bottom of `verify-all.sql`. All three columns must be `true`.

Send me any error text; each file is one transaction, so nothing is half applied.

## 3. Check the background worker (B3, 5 minutes)

```sql
select * from cron.job;
select * from cron.job_run_details order by start_time desc limit 20;
```

If `cron.job` is empty, run `./scripts/marketplace-print-vault-cron.sh` on your machine (it needs `MARKETPLACE_WORKER_SECRET` and `MARKETPLACE_TOKEN_KEY` set on the API) and paste its output into the SQL editor. Done when the job exists and its last runs say `succeeded`.

## 4. Deploy straight to main and the live database (decision 2026-11-27: no staging)

There is no staging project. Changes ship from `main` to the live database, so the safety nets are the backup in step 1, additive SQL (each file is one transaction with a 5 second lock timeout), feature switches, and the verify queries.

1. Always take the backup in step 1 first and write its time in `docs/marketplace/release-gate-log.md`.
2. Run SQL files one at a time, then `verify-all.sql`. Stop at the first error and send me the text.
3. Marketplace checkout is part of the app for Food, Mart, and Experts. Each line is switched on in Office under Settings, Hub service lines. `MARKETPLACE_CHECKOUT_LINES` is not a switch. Send is on for a customer after Bitbanker identity verification; do not set `CIUNA_SEND_VERIFICATION_GATE=off` in production. Delivery requests are on for every store (file 23) and can be switched off per store. To stop new checkouts in an incident, turn the hub service line off in Office, or turn on maintenance mode.
4. Keep the production service-role key off laptops: put it only in the Vercel production project. Local development uses `api/.env` with the sandbox payment keys and your own test account.
5. Demo data stays out of production (step 6). Use the Seller and Office mock modes (`NEXT_PUBLIC_SELLER_MOCK`, the Office mock) and the design-review captures for demos.

Done when the backup exists, the SQL for the release is applied, `verify-all.sql` shows no false rows and the first real order is watched end to end.

## 5. Set send limits on production (B11, 10 minutes, compliance confirms)

Until rows exist, sending money is not capped. `select count(*) from send_limits;` is 0 today.

1. Office, Send limits.
2. Enter the schedule in section 14 of the readiness plan (per verification level: per transfer, per day, per month).
3. Have whoever owns compliance confirm the amounts before you save.

Done when `select count(*) from send_limits;` is above 0 and the Send screen shows a range.

## 6. Remove demo data from production (B12, 5 minutes)

18 demo products and the demo stores are live. Remove them before real customers browse.

1. Paste `supabase/deploy/demo-data-remove.sql`, run it. It refuses to run if a real order or booking points at a demo row.
2. `select count(*) from hub_products where owner_team = 'demo';` must return 0.
3. Use the mock modes for demos instead (step 4).

## 7. API environment values (C1, 15 minutes)

The Vercel `api` project holds only secrets and the few values that differ between sandbox and production. Everything else is a default in the code and must NOT be set in Vercel (an old value there would override the default):

- Public URLs: `https://app.ciuna.com`, `https://bk.ciuna.com` (Office), `https://seller.ciuna.com`, `https://api.ciuna.com` (`packages/shared/src/constants/urls.ts`). No `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_OFFICE_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SELLER_URL`, `CORS_ALLOWED_ORIGINS`.
- Email sender: region `eu-west-2`, from `hello@ciuna.com`, name `Ciuna`, reply-to `support@ciuna.com` (`api/lib/ses-config.ts`). No `SES_*` or `AWS_REGION`.
- Bitbanker host: chosen from `BITBANKER_ENVIRONMENT` (`api/lib/bitbanker/config.ts`). No `BITBANKER_API_BASE_URL`. Production outbound goes through `https://bb-relay.ciuna.com` in code. No `BITBANKER_RELAY_URL`.

Set these in Vercel (Production):

| Name | What it is |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | secret, api only |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public, this project's values |
| `JWT_SECRET`, `WEBHOOK_SECRET`, `CRON_SECRET`, `INTERNAL_API_SECRET` | random secrets, 32+ characters, all different |
| `MERCHANT_PAYOUT_KEY` | `openssl rand -base64 32`. **Keep a copy in your password manager.** Without it payout details cannot be read back. No fallback in production |
| `MARKETPLACE_WORKER_SECRET`, `MARKETPLACE_TOKEN_KEY` | worker secret, and base64 32-byte key (never change the key once replay records exist) |
| `YOOKASSA_SHOP_ID`, `YOOKASSA_SECRET_KEY` | sandbox keys until you go live |
| `BITBANKER_ENVIRONMENT` (`sandbox` or `production`), `BITBANKER_API_KEY`, `BITBANKER_API_SECRET` | the keys must belong to that environment |
| `BITBANKER_RELAY_SECRET` | shared secret with `bb-relay` on the Finland VM (`/opt/bb-relay/relay.env`). Production only |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | SES sending |
| `ADMIN_TRANSACTION_NOTIFICATION_EMAIL` | only if it is not `admin@ciuna.com` |

## 8. Error tracking and cron monitors (removed 2026-11-27)

Sentry forwarding and the heartbeat pings were taken out of the code. Errors from the API and the apps are scrubbed and written as one `ERROR_REPORT` line in the Vercel logs (search for it in Vercel, Logs). Cron health is read from the Vercel cron log and from Office, Marketplace, Exceptions. A vendor monitor can be added later; `docs/build-plan/launch-readiness.md` section 4 lists what to watch.

## 10. Vercel (C9, 15 minutes)

- Plan: the API needs **Pro** (cron every minute and every 15 minutes is not allowed on Hobby).
- Each project needs a root directory, domain and environment documented in `docs/marketplace/release-gate-log.md`: `api` (root `api`, `api.ciuna.com`), `seller` (root `seller`), `office` (root `office`).
- Preview deployments must not carry production keys: leave them without Supabase keys (previews show the mock mode) or disable previews for the API.
- Delete the root `vercel.json` (it still describes the removed `web/` site) or leave it unused; every project sets its own root.

## 11. Checks only you can do in the Supabase dashboard (G4)

- Storage: buckets `kyc-documents`, `transaction-receipts` and `merchant-documents` must show **Private**. (`merchant-assets` is public on purpose: logos and listing images only.)
- Authentication: turn on MFA for staff, and set a minimum password length.
- Decide about `payment_methods`: the anonymous key can read Ciuna's receiving bank details (two active rows). If only signed-in customers should see them, tighten the policy; if they are meant to be public, add the table to `PUBLIC_TABLES` for `scripts/rls-probe.mjs`.

## 12. Accounts and devices (H, R1, R7)

Apple Developer and Google Play accounts connected to EAS (`eas login`, then `eas credentials`); a review account per language for the stores; devices from H3 (one recent iPhone, one small iPhone, one mid-range Android, one large screen). Store text is drafted in `docs/release/store-listing.md`.

## 13. YooKassa native build (F9)

YooMoney's SDK hosts are not reachable from this network. Run `eas build --profile production --platform ios` (and Android) from a network that reaches `git.yoomoney.ru`, or let EAS build it. Pilot payments use the web widget and `/pay/[transactionId]` until the native build is verified.

## 14. Legal (G5)

Counsel signs Terms, Privacy, seller agreement, payout terms, KYC limits copy, refund policy, referral terms and names the 54-FZ receipt owner. Replace placeholder numbers with the Office values from step 5.

## 15. App builds (R2, H1)

`mobile/eas.json` has profiles `development` (team dev client), `preview` (internal testers, built against the live API with test accounts) and `production` (store builds, build numbers increase automatically). There is no staging profile to use. Set the production values once with EAS environment variables, then build:

```bash
cd mobile
eas env:create --environment production --name EXPO_PUBLIC_API_URL --value https://api.ciuna.com --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://<project-ref>.supabase.co --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <anon key> --visibility plaintext
eas build --profile preview --platform all
```

Use `--profile production` for store builds. The anon key is public by design; never put a service-role key in an `EXPO_PUBLIC_` variable.

## 16. Baseline schema for an empty database (B6)

The core tables (`users`, `transactions`, `hub_products`, `hub_vendors` and others) were created in the Supabase dashboard and exist in no migration, so an empty project cannot be built from the repository alone. Generate the missing file once, from production, with the structure only (no data):

```bash
pg_dump "$PRODUCTION_DATABASE_URL" --schema-only --no-owner --no-privileges --schema=public > supabase/baseline/00000000000000_baseline.sql
```

Review it for anything private, commit it, then build a scratch project from it plus `supabase/migrations` to prove it works (steps 1 to 6 of `launch-readiness.md` section 1). I cannot do this: it needs the production connection string.

## 17. Android (F11)

The Android SDK on this Mac has platform tools, build tools and system images but no command line tools and no emulator device, and the app has never run on Android. Install them (Android Studio, SDK Manager, "Android SDK Command-line Tools"), create a Pixel emulator, then from `mobile/`: `npx expo prebuild --platform android` and `npx expo run:android`. Check the tab bar, sheets, keyboard, the back gesture, push and the YooKassa sheet; write what breaks in the plan.

## 18. Race tests (B8): decision, no staging

`scripts/marketplace-postgres-races.sh` and the two-connection payout tests change data, so they never run against the live database. With no staging project they are replaced by two protections: the advisory locks and row locks in the SQL (proven on the local PGlite suite for the check-and-insert being one step), and the live Office checks. After launch, watch Office, Marketplace, Exceptions, "slot conflict" (more paid orders than a point's capacity) and the payout queue. If either ever shows a row, stop that feature and send me the order ids.

## 19. Release pickup points and delivery requests (about 30 minutes, then a pilot)

Plan: `docs/build-plan/pickup-and-delivery-request.md`. Nothing here is applied yet. It goes straight to production, behind the backup and the switches in step 4.

1. **Back up** (step 1). Write the time in `docs/marketplace/release-gate-log.md`.
2. **Deploy the API and the apps first** (or in the same window). The API tolerates the SQL not being run yet: slots, delivery requests and the new jobs return nothing or "not available" instead of failing. The customer app, seller portal and Office need the API from this release.
3. **Run `supabase/deploy/pickup-and-delivery-requests.sql`** in the SQL editor (file 22 in `RUN-ORDER.md`; it needs file 1, `seller-portal-all.sql`, already run). It takes a short lock on `marketplace_orders`; if it reports a lock timeout, nothing changed, run it again a minute later. It is safe to run twice.
4. **Run `supabase/deploy/verify-all.sql`.** No row may show `ok = false`. Then:
   `select count(*) from vendor_pickup_points;` should equal the number of stores that had a pickup location (every store with one gets a single point named "Pickup", no weekly hours, so it behaves as before).
5. **Check the per-minute job.** `/api/cron/order-notifications` now also runs the pickup reminder and the "arrange delivery" alert; its JSON answer has `pickups` and `nudges`. Both must be present and not an error (step 3 of this file explains how to look at the worker and heartbeat).
6. **Pilot, one city and a few stores.** Delivery requests are on for every store from file 23 (`delivery-requests-default-on.sql`); a seller can switch them off (Delivery and pickup page) and Office can per merchant, with a reason. Pickup points work for any store that adds weekly hours to its point. Ask each pilot seller to add a point with hours, then place a test pickup order and a test delivery request end to end: pay, accept, Ready for pickup, Hand over with the code; arrange delivery, mark delivered.
7. **Watch**: Office, Marketplace, Exceptions tab (delivery not arranged, not collected, slot conflict) and Analytics, Logistics tab (share of delivery requests, time to arranged, uncollected rate, checkout funnel). These numbers are the input to the decision on a courier integration.
8. **Two things only you can decide before launch**: the refund policy when a buyer never collects (today Office can only complete the order or handle it through the existing refund path once cancelled), and when the seller is paid on a delivery request (today as for any order, on completion). The Russian carrier guides are a draft: approve or edit them in Office, Settings, Seller guides.

**If something goes wrong.** Sellers can switch delivery requests off themselves and Office can do it per merchant, which stops new delivery requests at once. A seller can deactivate a pickup point. The new SQL is additive (new tables and columns, plus replaced functions); rolling back means deploying the previous API, which ignores the new columns. Do not drop the tables: orders refer to them. `marketplace_create_order` and `seller_roles_for` were replaced; the previous bodies are in `20260925090000_marketplace_lifecycle.sql` and `20261016140000_order_messages.sql` if they ever need restoring.

**Not proven on a real database:** the two-buyers-one-last-slot race (step 18). The local test proves the check and the insert are one step; protection against two truly parallel orders rests on an advisory lock, and Office shows a slot conflict if it ever happens.

## 20. Release the gap fixes of 2026-12-24
1. In the Supabase SQL Editor run the files from row 28 of `supabase/deploy/RUN-ORDER.md` to the last numbered row, in order, then `verify-summary.sql`. The API can be deployed first: a feature whose file has not run stays unavailable.
2. Supabase, Authentication: keep "Secure email change" on and add the customer app's `/profile` address to the allowed redirect URLs.
3. YooKassa, before setting `YOOKASSA_REFUNDS_ENABLED=true`: enable the `refund.succeeded` notification to `/api/webhooks/yookassa`, then try a full and a partial refund with test keys (bank card or YooMoney; SBP cannot be tested in the test shop).
