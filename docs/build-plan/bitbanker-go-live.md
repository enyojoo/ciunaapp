# Bitbanker go-live checklist: where Ciuna stands (2026-11-27)

Source: Bitbanker's "Чек-лист Партнера по готовности к выводу интеграции в Production" and the limits page in their SBP API document (RUB to USDT). Code lives in `api/lib/bitbanker`, webhooks in `api/app/api/webhooks/bitbanker`. Tests: `npm run test:bitbanker -w api`.

## Done in code
| Checklist item | Where |
| --- | --- |
| 3. `full_sign` on every POST and signed GET, fresh timestamp and UUID nonce per attempt, tested with a valid and a tampered body | `signing.ts`, `client.ts` |
| 3. Webhook signature checked, unsigned or wrong ones get 401 | `webhook-verify.ts`, both webhook routes |
| 3. Keys only in environment variables | `config.ts` |
| 5. `Idempotency-Key` on invoices and client registration; a timeout or 5xx leaves the attempt pending so the retry repeats the call with the same key | `send-transfer-service.ts` |
| 6. 2xx only when a webhook was handled; a processing failure returns 500 and the retry is processed again (the inbox lets an unprocessed body through) | `payments/route.ts`, `events/route.ts`, `db.ts` |
| 6. Duplicate and out-of-order webhooks are safe | `reconcile-payment.ts` (replay test) |
| 4. Statuses captured, authorized, declined, failed, cancelled, expired handled; a short payment is held for a person; a payment after cancel is flagged `paid_after_cancel` for an Office refund | `invoice-status.ts`, `reconcile-payment.ts` |
| 7. Timeout on every call (15 s, `BITBANKER_TIMEOUT_MS`), retries with backoff only for calls that are safe to repeat | `client.ts` |
| 8. 429 is retried honouring Retry-After and reported as 429 when it persists | `client.ts` |
| 8. Per-customer SBP limits checked before a quote and before an invoice: one QR 1,000 to 50,000 RUB, 100,000 per day (Moscow midnight), 600,000 per month, 2 paid and 4 created per day, block after 3 unpaid in a row; messages in six languages | `sbp-limits.ts`, `send-quote-service.ts`, `packages/shared/src/money/send-amount-limits.ts` |
| 9. Logs carry route and request id, secrets and personal data are scrubbed | `error-report.ts` |
| QR life of one hour shown as a countdown | customer app waiting screen |
| `is_verified_for_sbp` polled and updated by the events webhook | `eligibility-service.ts`, `events/route.ts` |

## Needs you (Bitbanker side and operations)
1. Signed agent contract, commercial terms, and your company's own KYC (checklist 1).
2. A PROD account with its own API key and secret, and `BITBANKER_ENVIRONMENT=production` with the PROD keys on Vercel (2). Dev and prod keys differ.
3. Send Bitbanker your outgoing IPs and whitelist theirs (3). Vercel functions have no fixed outgoing address: enable Vercel Static IPs for the `api` project, or send the calls through a proxy with a fixed IP, and give Bitbanker that address.
4. Run the sandbox cases with a test customer: below 1,000 RUB captured, 1,000 to 2,000 declined, 2,000 to 3,000 failed, 4,000 to 5,000 expired, 5,000 to 6,000 authorized (4). The code paths are unit tested; the sandbox run proves the wiring. Also force one rejected identity check and confirm the payload maps through `api/lib/bitbanker/kyc-reasons.ts` (unknown codes stay generic). Do not set `CIUNA_SEND_VERIFICATION_GATE=off` on production.
5. Name the people who watch the launch, the escalation channel to Bitbanker and your plan if conversions fail (rubles then stay on your Bitbanker balance) (9, 10).
6. Give Bitbanker 24 hours notice of the release date. Launch Monday to Thursday, not on a weekend or holiday (12).
7. One real payment at the minimum amount on PROD, with its webhook and the reconciliation export (11).
8. USDT withdrawal: with `auto_withdraw` off, USDT stays on your Bitbanker balance and is withdrawn by hand in their dashboard; the network fee comes out of the withdrawal.

## Per-phone limits and the unlocked rate (fixed 2026-11-27)
- **Limits per phone:** Bitbanker counts per phone number or tax id. Ciuna now adds up the usage of every account that shares a phone (`users.phone_digits`, SQL file 24; without the file it counts per account). A different phone, or a tax id Ciuna never sees, is still Bitbanker's call at payment time.
- **Rate not locked:** the customer's receive amount is Ciuna's own rate and is fixed in the quote. What can move is the USDT Bitbanker buys after payment. The webhook now reads the conversion (`exchange_deal`, `volume_take_final`, USDT only) and stores it with the quote's prediction and the USDT the payout needs. `gateway_status` becomes `paid` (not converted yet), `converted`, or `usdt_shortfall` (less USDT than the payout needs; also logged). Office, Transactions shows a red flag for `usdt_shortfall`, `amount_mismatch` and `paid_after_cancel`. Release a payout only after `converted`.
- **Missed webhooks:** the waiting screen and a per-minute sweep (`lib/bitbanker/sweep.ts`, from the notifications cron) read the invoice back and apply it the same way.
- **Errors:** provider errors never reach the customer; they get "verify again" or "temporarily unavailable" in their language, and the provider text goes to the log.
- **Every payment is honoured (decision 2026-11-27):** Bitbanker cannot cancel or shorten a QR, so the app is built so a late payment can never need a refund or leave Ciuna exposed. Two clocks (SQL file 25): the rate guarantee (`rate_locked_until`, 10 minutes) and the QR's life (`payment_expires_at`, 58 minutes, inside the QR's hour). Just before the guarantee ends, `lib/bitbanker/requote.ts` checks the same QR amount against a fresh prediction and today's USDT desk rate and renews it while the payout is still covered; otherwise it lapses and the waiting screen says "the rate guarantee ended, if you pay now your recipient gets the amount at today's rate". Whatever happens (customer cancels, the transfer times out, the customer pays at minute 40), a paid invoice brings its transfer back to processing and `lib/bitbanker/settlement.ts` settles the amount on the USDT that actually arrived: paid inside the guarantee, the quoted amount stands (a shortfall is absorbed and shown amber in Office); paid after it, the quoted amount stands if the USDT still covers it (0.5% tolerance), otherwise the recipient gets what the USDT buys at the desk rate, rounded down, never more USDT out than in. The customer sees both amounts on the transfer; Office sees an amber Repriced badge. Release a payout only when the transfer shows Converted: that is when the amount is final. `paid_after_cancel` no longer exists. The panel also tells the customer that a payment to the QR is always completed.

## Identity verification screen (2026-11-27)
- **Where it opens:** native runs the verification page inside the sheet in a WebView (iOS page sheet, Android full sheet). Web cannot put it in an iframe: the page sends `X-Frame-Options: DENY` (checked on `ext.kyc.chain-bridge.org`), so the browser refuses, and Bitbanker confirmed (2026-12) that they have no setting to allow framing and none planned. On web the customer sees Ciuna's own drop-up (phone width) or dialog (desktop) with the status, and the page opens in a small window that the tap itself opens (a browser blocks a window that is not opened straight from a tap). If the window is blocked the sheet says so and its button opens it. When the window closes the app checks the result at once.
- **Camera on phones:** the identity check needs the camera (passport photo and selfie). `mobile/app.json` now declares the iOS camera and microphone reasons and the Android `CAMERA` and `MODIFY_AUDIO_SETTINGS` permissions. A **new native build** (EAS) is needed for these to apply; without them iOS blocks the camera inside the WebView.
- **Copy:** the screen, sheet and hub were rewritten in six languages: what the check is, a "Have ready" list (valid passport, a +7 phone number, good light), where the check runs, and what happens next, without the word KYC or the provider's name.
- **Address of the screen:** `/verification/check` (no provider name). The old `/verification/bitbanker` stays as a redirect for links and older builds. The screen opens plain with a Start verification button; the sheet opens only when the customer taps it.

## Decision: web verification opens in a window, no iframe (2026-12-07)
Bitbanker confirmed they have no setting to let the verification page be framed and it is not planned for the near future (they put it in their backlog). So we do without it:
- **Web:** Ciuna's drop-up (phone width) or dialog (desktop) stays as the status screen, and the verification page opens in a small window that the Start tap opens. The sheet shows waiting, popup-blocked and "window closed, checking your result" states, and closes when the customer is verified. This is the supported route in Bitbanker's own document (open `kyc_url` in a new tab).
- **Native:** the page runs inside the sheet in a WebView, as built.
- **Code:** the optional iframe path and the `EXPO_PUBLIC_KYC_EMBED_WEB` setting were removed; do not set that variable.
- **If it matters later:** the only other ways in are a same-tab redirect with a return link (needs the partner to support a return URL) or a verification flow of our own (Sumsub directly, which means our own Sumsub account and collecting the data ourselves). Neither is planned.
