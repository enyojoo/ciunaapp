import test from "node:test"
import assert from "node:assert/strict"
import { attachFullSign, verifyFullSign, canonicalJson, newNonce } from "../../lib/bitbanker/signing"
import { sbpLimitError, mskPeriodStarts, EMPTY_SBP_USAGE, loadSbpUsage, accountsSharingPhone } from "../../lib/bitbanker/sbp-limits"
import { readInvoiceOutcome, paidAmountMatches, readConversion, usdtShort } from "../../lib/bitbanker/invoice-status"
import { bitbankerRequest, BitbankerApiError, isTransientBitbankerError } from "../../lib/bitbanker/client"
import { bitbankerRelayUrl } from "../../lib/bitbanker/config"
import { reconcileInvoice } from "../../lib/bitbanker/reconcile-payment"
import { settleOnReceivedUsdt } from "../../lib/bitbanker/settlement"

process.env.BITBANKER_API_KEY = "test-key"
process.env.BITBANKER_API_SECRET = "test_api_secret"
process.env.BITBANKER_API_BASE_URL = "https://bitbanker.test"
process.env.BITBANKER_RETRY_BASE_MS = "0"
process.env.BITBANKER_VERIFY_RESPONSES = "0"

// ---- signing

test("full_sign: canonical json sorts keys, a valid signature verifies, a tampered body or secret does not", () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}')
  const signed = attachFullSign({ client_id: "c1", timestamp: 1778660000, nonce: "n1", amount: 1000 }, "s3cret")
  assert.equal(verifyFullSign(signed, "s3cret"), true)
  assert.equal(verifyFullSign({ ...signed, amount: 1001 }, "s3cret"), false)
  assert.equal(verifyFullSign(signed, "other"), false)
  assert.equal(verifyFullSign({ ...signed, full_sign: "" }, "s3cret"), false)
})

test("nonce is a UUID and never repeats", () => {
  const a = newNonce(), b = newNonce()
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  assert.notEqual(a, b)
})

// ---- limits

test("SBP limits: one QR up to 500,000, daily amount exactly at 500,000 passes, one kopeck over fails", () => {
  const usage = { ...EMPTY_SBP_USAGE, paidTodayAmount: 250000, paidTodayCount: 1 }
  assert.equal(sbpLimitError(250000, usage), null)
  assert.equal(sbpLimitError(500000, EMPTY_SBP_USAGE), null)
  assert.equal(sbpLimitError(500000.01, EMPTY_SBP_USAGE)?.code, "sbp_max_qr")
  assert.equal(sbpLimitError(250000.01, usage)?.code, "sbp_daily_limit")
})

test("SBP limits: five paid today, eight created today, rolling 7-day total", () => {
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, paidTodayCount: 4 }), null)
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, paidTodayCount: 5 })?.code, "sbp_daily_limit")
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, createdToday: 7 }), null)
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, createdToday: 8 })?.code, "sbp_daily_limit")
  assert.equal(sbpLimitError(1000, { ...EMPTY_SBP_USAGE, paidWeekAmount: 899000 }), null)
  assert.equal(sbpLimitError(1000.01, { ...EMPTY_SBP_USAGE, paidWeekAmount: 899000 })?.code, "sbp_weekly_limit")
})

test("SBP limits: unpaid QR codes: two pass, three need a confirmation, four are blocked", () => {
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, unpaidStreak: 2 }), null)
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, unpaidStreak: 3 })?.code, "sbp_last_chance")
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, unpaidStreak: 3 }, { acknowledgeLastChance: true }), null)
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, unpaidStreak: 4 }, { acknowledgeLastChance: true })?.code, "sbp_unpaid_block")
})

test("Moscow day and month start at midnight Moscow time", () => {
  const { day, month } = mskPeriodStarts(new Date("2026-11-30T22:30:00Z")) // 01:30 on 1 December in Moscow
  assert.equal(day.toISOString(), "2026-11-30T21:00:00.000Z")
  assert.equal(month.toISOString(), "2026-11-30T21:00:00.000Z")
})

// ---- statuses (Bitbanker's sandbox ranges: <1000 captured, 1000-2000 declined, 2000-3000 failed, 4000-5000 expired, 5000-6000 authorized)

test("invoice statuses map to one outcome", () => {
  const sbp = (status: string, extra: Record<string, unknown> = {}) => ({ sbp_info: { status }, ...extra })
  assert.equal(readInvoiceOutcome(sbp("captured", { payed: true, payed_amount: 900 })).state, "paid")
  assert.equal(readInvoiceOutcome(sbp("declined")).state, "failed")
  assert.equal(readInvoiceOutcome(sbp("failed")).state, "failed")
  assert.equal(readInvoiceOutcome(sbp("cancelled")).state, "failed")
  assert.equal(readInvoiceOutcome(sbp("expired")).state, "expired")
  assert.equal(readInvoiceOutcome(sbp("authorized", { payed: true })).state, "authorized")
  assert.equal(readInvoiceOutcome(sbp("pending")).state, "waiting")
  assert.equal(readInvoiceOutcome({ payed: true }).state, "paid")
  assert.equal(readInvoiceOutcome({}).state, "waiting")
})

test("a payment short of the QR amount is not accepted, an exact or higher one is", () => {
  assert.equal(paidAmountMatches(1000, 1000), true)
  assert.equal(paidAmountMatches(1000.5, 1000), true)
  assert.equal(paidAmountMatches(999.97, 1000), false)
  assert.equal(paidAmountMatches(null, 1000), true)
})

// ---- client

type Call = { url: string; method: string; headers: Record<string, string>; body: any }
function mockFetch(responses: (Response | Error)[]) {
  const calls: Call[] = []
  const original = globalThis.fetch
  globalThis.fetch = (async (url: any, init: any) => {
    calls.push({ url: String(url), method: init?.method, headers: init?.headers, body: init?.body ? JSON.parse(init.body) : null })
    const next = responses.shift()
    if (!next) throw new Error("unexpected extra call")
    if (next instanceof Error) throw next
    return next
  }) as typeof fetch
  return { calls, restore: () => { globalThis.fetch = original } }
}
const json = (status: number, body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers })

test("client: a GET is retried after a 503 and then succeeds; every attempt is signed afresh", async () => {
  const m = mockFetch([json(503, { error: "busy" }), json(200, { ok: true })])
  try {
    const r = await bitbankerRequest<{ ok: boolean }>({ method: "GET", path: "/api/v2/invoices", query: { id: "i1" }, signQuery: true })
    assert.equal(r.ok, true)
    assert.equal(m.calls.length, 2)
    const nonce = (u: string) => new URL(u).searchParams.get("nonce")
    assert.notEqual(nonce(m.calls[0].url), nonce(m.calls[1].url))
    assert.ok(new URL(m.calls[1].url).searchParams.get("full_sign"))
  } finally { m.restore() }
})

test("client: a POST with an Idempotency-Key is retried with the same key and a new nonce and signature", async () => {
  const m = mockFetch([new TypeError("fetch failed"), json(200, { id: "inv_1" })])
  try {
    const r = await bitbankerRequest<{ id: string }>({ method: "POST", path: "/api/v2/invoices", body: { amount: 1000 }, idempotencyKey: "key-1" })
    assert.equal(r.id, "inv_1")
    assert.equal(m.calls.length, 2)
    assert.equal(m.calls[0].headers["Idempotency-Key"], "key-1")
    assert.equal(m.calls[1].headers["Idempotency-Key"], "key-1")
    assert.notEqual(m.calls[0].body.nonce, m.calls[1].body.nonce)
    assert.equal(verifyFullSign(m.calls[1].body, "test_api_secret"), true)
  } finally { m.restore() }
})

test("relay url is bb-relay.ciuna.com in production and unused in sandbox", () => {
  const env = process.env.BITBANKER_ENVIRONMENT
  const url = process.env.BITBANKER_RELAY_URL
  try {
    delete process.env.BITBANKER_RELAY_URL
    process.env.BITBANKER_ENVIRONMENT = "sandbox"
    assert.equal(bitbankerRelayUrl(), "")
    process.env.BITBANKER_ENVIRONMENT = "production"
    assert.equal(bitbankerRelayUrl(), "https://bb-relay.ciuna.com")
    process.env.BITBANKER_RELAY_URL = "off"
    assert.equal(bitbankerRelayUrl(), "")
  } finally {
    if (env === undefined) delete process.env.BITBANKER_ENVIRONMENT
    else process.env.BITBANKER_ENVIRONMENT = env
    if (url === undefined) delete process.env.BITBANKER_RELAY_URL
    else process.env.BITBANKER_RELAY_URL = url
  }
})

test("client: BITBANKER_RELAY_URL posts through /forward instead of Bitbanker", async () => {
  process.env.BITBANKER_RELAY_URL = "https://bb-relay.ciuna.com"
  process.env.BITBANKER_RELAY_SECRET = "relay-secret"
  const m = mockFetch([json(200, { status: 200, body: JSON.stringify({ ok: true }) })])
  try {
    const r = await bitbankerRequest<{ ok: boolean }>({ method: "GET", path: "/api/v2/prediction-sbp", signQuery: true })
    assert.equal(r.ok, true)
    assert.equal(m.calls.length, 1)
    assert.equal(m.calls[0].url, "https://bb-relay.ciuna.com/forward")
    assert.equal(m.calls[0].headers.Authorization, "Bearer relay-secret")
    assert.equal(m.calls[0].body.origin, "https://bitbanker.test")
    assert.match(String(m.calls[0].body.path), /^\/api\/v2\/prediction-sbp/)
  } finally {
    delete process.env.BITBANKER_RELAY_URL
    delete process.env.BITBANKER_RELAY_SECRET
    m.restore()
  }
})

test("client: a POST without a key is never sent twice", async () => {
  const m = mockFetch([json(503, {}), json(200, { ok: true })])
  try {
    await assert.rejects(bitbankerRequest({ method: "POST", path: "/api/v2/partner-clients", body: { a: 1 } }), (e: any) => e instanceof BitbankerApiError && e.status === 503)
    assert.equal(m.calls.length, 1)
  } finally { m.restore() }
})

test("client: 429 is retried (honouring Retry-After) and reported as 429 when it persists; 400 is not retried", async () => {
  let m = mockFetch([json(429, {}, { "retry-after": "0" }), json(429, {}, { "retry-after": "0" }), json(429, {}, { "retry-after": "0" })])
  try {
    await assert.rejects(bitbankerRequest({ method: "GET", path: "/x", signQuery: true }), (e: any) => e.status === 429 && /rate limited/.test(e.message) && isTransientBitbankerError(e))
    assert.equal(m.calls.length, 3)
  } finally { m.restore() }
  m = mockFetch([json(400, { message: "bad" }), json(200, {})])
  try {
    await assert.rejects(bitbankerRequest({ method: "GET", path: "/x", signQuery: true }), (e: any) => e.status === 400 && !isTransientBitbankerError(e))
    assert.equal(m.calls.length, 1)
  } finally { m.restore() }
})

test("client: every request has a timeout signal and a timeout becomes a transient 503", async () => {
  const original = globalThis.fetch
  let sawSignal = false
  globalThis.fetch = (async (_u: any, init: any) => { sawSignal = !!init.signal; throw Object.assign(new Error("timed out"), { name: "TimeoutError" }) }) as typeof fetch
  try {
    await assert.rejects(bitbankerRequest({ method: "GET", path: "/x", signQuery: true }), (e: any) => e.status === 503 && isTransientBitbankerError(e))
    assert.equal(sawSignal, true)
  } finally { globalThis.fetch = original }
})

// ---- webhook reconciliation (in-memory stand-in for the database)

function fakeAdmin(tx: Record<string, unknown>, payable = 1000, quote: Record<string, unknown> | null = null) {
  const rows = { transactions: { ...tx }, attempts: { sbp_payable_amount: payable, status: "invoice_created" }, quote }
  const chain = (table: "transactions" | "bitbanker_payment_attempts" | "send_quotes") => {
    const api: any = {
      select: () => api,
      eq: () => api,
      maybeSingle: async () => ({ data: table === "transactions" ? rows.transactions : table === "send_quotes" ? rows.quote : rows.attempts, error: null }),
      update: (patch: Record<string, unknown>) => ({ eq: async () => { Object.assign(table === "transactions" ? rows.transactions : rows.attempts, patch); return { error: null } } }),
    }
    return api
  }
  return { rows, admin: { from: (t: string) => chain(t as any) } as any }
}
const invoice = (status: string, payed: boolean, amount?: number) => ({ id: "inv_1", payed, payed_amount: amount, sbp_info: { status, amount: 1000 } })
const base = { transaction_id: "CIU-1", status: "pending", payment_provider: "bitbanker", total_amount: 1000 }

test("webhook: captured and fully paid moves a pending transfer to processing, once", async () => {
  const f = fakeAdmin(base)
  const fetchInv = (async () => invoice("captured", true, 1000)) as any
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, fetchInv), "paid")
  assert.equal(f.rows.transactions.status, "processing")
  assert.equal(f.rows.transactions.gateway_status, "paid")
  assert.equal(f.rows.attempts.status, "paid")
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, fetchInv), "already_paid")
  assert.equal(f.rows.transactions.status, "processing")
})

test("webhook: a short payment is held for a person, not accepted", async () => {
  const f = fakeAdmin(base)
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, (async () => invoice("captured", true, 900)) as any), "amount_mismatch")
  assert.equal(f.rows.transactions.status, "pending")
  assert.equal(f.rows.transactions.gateway_status, "amount_mismatch")
})

test("webhook: a payment after the transfer was cancelled is honoured, not refunded: the transfer comes back to processing", async () => {
  const f = fakeAdmin({ ...base, status: "cancelled" })
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, (async () => invoice("captured", true, 1000)) as any), "paid_revived")
  assert.equal(f.rows.transactions.status, "processing")
  assert.equal(f.rows.transactions.gateway_status, "paid")
  assert.equal(f.rows.attempts.status, "paid")
})

test("webhook: declined, failed and expired close a pending transfer; authorized waits", async () => {
  for (const [status, result] of [["declined", "failed"], ["failed", "failed"], ["expired", "expired"]] as const) {
    const f = fakeAdmin(base)
    assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, (async () => invoice(status, false)) as any), result)
    assert.equal(f.rows.transactions.status, "cancelled")
    assert.equal(f.rows.attempts.status, result)
  }
  const f = fakeAdmin(base)
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, (async () => invoice("authorized", true)) as any), "authorized")
  assert.equal(f.rows.transactions.status, "pending")
  assert.equal(f.rows.transactions.gateway_status, "authorized")
})

test("webhook: when the invoice cannot be read back, the signed body is used", async () => {
  const f = fakeAdmin(base)
  const failing = (async () => { throw new Error("down") }) as any
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1", payed: true, payed_amount: 1000, sbp_info: { status: "captured" } }, failing), "paid")
})

// ---- conversion: the rate is not locked, so what arrived is compared with what the payout needs

const deal = (take: number, currency = "USDT") => [{ volume_give: 1000, give_currency: "RUBR", volume_take: take, take_currency: currency, volume_take_final: take }]

test("conversion: a non-empty exchange_deal in USDT confirms it; empty or another currency does not", () => {
  assert.deepEqual(readConversion({ exchange_deal: deal(10.5) }), { done: true, usdtReceived: 10.5, currency: "USDT" })
  assert.equal(readConversion({ exchange: deal(4) }).usdtReceived, 4)
  assert.equal(readConversion({ exchange_deal: [] }).done, false)
  assert.equal(readConversion({}).done, false)
  assert.equal(readConversion({ exchange_deal: deal(10, "BTC") }).done, false)
  assert.equal(usdtShort(9.99, 10), true)
  assert.equal(usdtShort(10, 10), false)
  assert.equal(usdtShort(9.9995, 10), false)
  assert.equal(usdtShort(null, 10), false)
})

const desk = (rate: number | null) => ({ deskRate: async () => rate })
const NOW0 = Date.parse("2026-11-27T10:00:00Z")
const lockedTx = (extra: Record<string, unknown> = {}) => ({ ...base, receive_amount: 16000, receive_currency: "NGN", rate_locked_until: new Date(NOW0 + 10 * 60_000).toISOString(), ...extra })
// 16,000 NGN at 1,600 per USDT = 10 USDT needed

test("settlement: inside the guarantee the quoted amount stands; after it, only what the USDT that arrived buys", () => {
  const input = { originalReceive: 16000, deskLocalPerUsdt: 1600 }
  assert.deepEqual(settleOnReceivedUsdt({ ...input, receivedUsdt: 10.2, withinRateLock: false }), { requiredUsdt: 10, receivedUsdt: 10.2, receiveAmount: 16000, repriced: false, absorbedShortfallUsdt: 0 })
  assert.equal(settleOnReceivedUsdt({ ...input, receivedUsdt: 9.2, withinRateLock: true }).receiveAmount, 16000)
  assert.equal(settleOnReceivedUsdt({ ...input, receivedUsdt: 9.2, withinRateLock: true }).absorbedShortfallUsdt, 0.8)
  assert.equal(settleOnReceivedUsdt({ ...input, receivedUsdt: 9.96, withinRateLock: false }).repriced, false) // 0.4% short: absorbed
  const late = settleOnReceivedUsdt({ ...input, receivedUsdt: 9.5, withinRateLock: false })
  assert.equal(late.repriced, true)
  assert.equal(late.receiveAmount, 15200) // 9.5 USDT x 1,600
  assert.ok(late.receiveAmount <= 9.5 * 1600)
})

test("webhook: paid without a conversion yet is 'paid'; once converted inside the guarantee it is 'converted' and the amount is untouched", async () => {
  const f = fakeAdmin(lockedTx(), 1000)
  const at = { ...desk(1600), now: () => NOW0 + 5 * 60_000 }
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, { ...at, fetchInvoice: (async () => invoice("captured", true, 1000)) as any }), "paid")
  assert.equal(f.rows.transactions.gateway_status, "paid")
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, { ...at, fetchInvoice: (async () => ({ ...invoice("captured", true, 1000), exchange_deal: deal(10.2) })) as any }), "paid_converted")
  assert.equal(f.rows.transactions.gateway_status, "converted")
  assert.equal(f.rows.transactions.receive_amount, 16000)
  assert.equal((f.rows.transactions.settlement_metadata as any).repricing, undefined)
})

test("webhook: short on USDT inside the guarantee is absorbed and flagged; the recipient still gets the quoted amount", async () => {
  const f = fakeAdmin(lockedTx(), 1000)
  const r = await reconcileInvoice(f.admin, { id: "inv_1" }, { ...desk(1600), now: () => NOW0 + 5 * 60_000, fetchInvoice: (async () => ({ ...invoice("captured", true, 1000), exchange_deal: deal(9.5) })) as any })
  assert.equal(r, "usdt_shortfall")
  assert.equal(f.rows.transactions.status, "processing")
  assert.equal(f.rows.transactions.gateway_status, "usdt_shortfall")
  assert.equal(f.rows.transactions.receive_amount, 16000)
  assert.equal((f.rows.transactions.settlement_metadata as any).usdt.absorbedShortfall, 0.5)
})

test("webhook: paid after the guarantee with the market against us reprices to the USDT that arrived, once, and a replay does not reprice again", async () => {
  const f = fakeAdmin(lockedTx(), 1000)
  const deps = { ...desk(1600), now: () => NOW0 + 20 * 60_000, fetchInvoice: (async () => ({ ...invoice("captured", true, 1000), exchange_deal: deal(9.5) })) as any }
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, deps), "repriced")
  assert.equal(f.rows.transactions.receive_amount, 15200)
  assert.deepEqual((f.rows.transactions.settlement_metadata as any).repricing, { originalReceive: 16000, receive: 15200, currency: "NGN", deskRate: 1600 })
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, deps), "repriced")
  assert.equal(f.rows.transactions.receive_amount, 15200)
  assert.equal((f.rows.transactions.settlement_metadata as any).repricing.originalReceive, 16000)
})

test("webhook: paid after the guarantee with the market in our favour keeps the quoted amount", async () => {
  const f = fakeAdmin(lockedTx(), 1000)
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, { ...desk(1600), now: () => NOW0 + 20 * 60_000, fetchInvoice: (async () => ({ ...invoice("captured", true, 1000), exchange_deal: deal(10.4) })) as any }), "paid_converted")
  assert.equal(f.rows.transactions.receive_amount, 16000)
})

test("webhook: a payment on a cancelled transfer that arrives converted is revived and settled like any late payment", async () => {
  const f = fakeAdmin(lockedTx({ status: "cancelled" }), 1000)
  const r = await reconcileInvoice(f.admin, { id: "inv_1" }, { ...desk(1600), now: () => NOW0 + 30 * 60_000, fetchInvoice: (async () => ({ ...invoice("captured", true, 1000), exchange_deal: deal(9.0) })) as any })
  assert.equal(r, "repriced")
  assert.equal(f.rows.transactions.status, "processing")
  assert.equal(f.rows.transactions.receive_amount, 14400)
})

test("webhook: with no desk rate the amount is left alone (and reported), never guessed", async () => {
  const f = fakeAdmin(lockedTx(), 1000)
  const r = await reconcileInvoice(f.admin, { id: "inv_1" }, { ...desk(null), now: () => NOW0 + 20 * 60_000, fetchInvoice: (async () => ({ ...invoice("captured", true, 1000), exchange_deal: deal(5) })) as any })
  assert.equal(r, "paid_converted")
  assert.equal(f.rows.transactions.receive_amount, 16000)
})

// ---- limits across accounts that share a phone

type Row = Record<string, any>
function fakeDb(tables: Record<string, Row[]>) {
  const from = (name: string) => {
    let rows = [...(tables[name] || [])]
    const q: any = {
      select: () => q,
      eq: (c: string, v: unknown) => { rows = rows.filter((r) => r[c] === v); return q },
      in: (c: string, vs: unknown[]) => { rows = rows.filter((r) => vs.includes(r[c])); return q },
      gte: (c: string, v: string) => { rows = rows.filter((r) => r[c] >= v); return q },
      order: (c: string, o: { ascending: boolean }) => { rows.sort((a, b) => (a[c] < b[c] ? 1 : -1) * (o.ascending ? -1 : 1)); return q },
      limit: (n: number) => { rows = rows.slice(0, n); return q },
      maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      then: (res: (v: unknown) => unknown) => res({ data: rows, error: null }),
    }
    return q
  }
  return { from } as any
}
const NOW = new Date("2026-11-27T12:00:00Z")
const tx = (user: string, status: string, amount: number, at = "2026-11-27T08:00:00Z") => ({ user_id: user, payment_provider: "bitbanker", status, total_amount: amount, created_at: at })

test("limits: accounts on one phone share one allowance; a different phone is separate", async () => {
  const db = fakeDb({
    users: [
      { id: "a", phone_digits: "9991234567" },
      { id: "b", phone_digits: "9991234567" },
      { id: "c", phone_digits: "9990000000" },
    ],
    transactions: [tx("a", "completed", 50000), tx("b", "processing", 40000), tx("c", "completed", 50000)],
  })
  assert.deepEqual((await accountsSharingPhone(db, "a")).sort(), ["a", "b"])
  const usage = await loadSbpUsage(db, "a", NOW)
  assert.equal(usage.paidTodayAmount, 90000)
  assert.equal(usage.paidTodayCount, 2)
  assert.equal(sbpLimitError(410001, usage)?.code, "sbp_daily_limit")
  assert.equal((await loadSbpUsage(db, "c", NOW)).paidTodayAmount, 50000)
})

test("limits: an unknown phone or a missing phone_digits column falls back to the account alone", async () => {
  const noPhone = fakeDb({ users: [{ id: "a", phone_digits: "" }], transactions: [tx("a", "completed", 1000), tx("z", "completed", 99000)] })
  assert.deepEqual(await accountsSharingPhone(noPhone, "a"), ["a"])
  assert.equal((await loadSbpUsage(noPhone, "a", NOW)).paidTodayAmount, 1000)
  const broken = { from: () => { throw new Error("column users.phone_digits does not exist") } } as any
  assert.deepEqual(await accountsSharingPhone(broken, "a"), ["a"])
})

test("limits: unpaid streak counts the newest cancelled or failed QR codes and stops at a paid or waiting one", async () => {
  const mk = (statuses: string[]) => fakeDb({ users: [{ id: "a", phone_digits: "" }], transactions: statuses.map((s, i) => tx("a", s, 1000, `2026-11-27T0${9 - i}:00:00Z`)) })
  assert.equal((await loadSbpUsage(mk(["cancelled", "cancelled", "cancelled", "completed"]), "a", NOW)).unpaidStreak, 3)
  assert.equal((await loadSbpUsage(mk(["cancelled", "pending", "cancelled", "cancelled"]), "a", NOW)).unpaidStreak, 1)
  assert.equal((await loadSbpUsage(mk(["completed", "cancelled"]), "a", NOW)).unpaidStreak, 0)
})

test("limits: a QR left pending past its payment window counts as unpaid, an open one does not", async () => {
  const row = (status: string, i: number, exp: string | null) => ({ ...tx("a", status, 1000, `2026-11-27T0${9 - i}:00:00Z`), payment_expires_at: exp })
  const lapsed = fakeDb({ users: [{ id: "a", phone_digits: "" }], transactions: [row("pending", 0, "2026-11-27T10:00:00Z"), row("cancelled", 1, null), row("completed", 2, null)] })
  assert.equal((await loadSbpUsage(lapsed, "a", NOW)).unpaidStreak, 2)
  const open = fakeDb({ users: [{ id: "a", phone_digits: "" }], transactions: [row("pending", 0, "2026-11-27T12:30:00Z"), row("cancelled", 1, null)] })
  assert.equal((await loadSbpUsage(open, "a", NOW)).unpaidStreak, 0)
})

test("limits: the week window is a rolling 7 days", async () => {
  const db = fakeDb({ users: [{ id: "a", phone_digits: "" }], transactions: [tx("a", "completed", 400000, "2026-11-21T13:00:00Z"), tx("a", "completed", 300000, "2026-11-19T12:00:00Z")] })
  assert.equal((await loadSbpUsage(db, "a", NOW)).paidWeekAmount, 400000)
})

// ---- errors shown to the customer, and the sweep for a missed webhook

import { bitbankerErrorCode } from "../../lib/bitbanker/error-map"
import { partnerSbpInvoiceBlockedReason } from "../../lib/bitbanker/partner-clients"
import { sweepBitbankerPayments } from "../../lib/bitbanker/sweep"

test("provider errors become Ciuna codes, never provider text", () => {
  const err = (status: number, body: unknown) => new BitbankerApiError("Bitbanker POST /api/v2/invoices failed", status, body)
  assert.equal(bitbankerErrorCode(err(400, { code: "PartnerClientDoesNotExist" })), "sbp_verify_required")
  assert.equal(bitbankerErrorCode(err(400, { code: "NeedCompleteKYC", data: { errors: ["PassportFailed"] } })), "sbp_verify_required")
  assert.equal(bitbankerErrorCode(err(400, "PartnerClientRequiredForSbpInvoice")), "sbp_verify_required")
  assert.equal(bitbankerErrorCode(new Error("Bitbanker SBP invoice requires a verified partner client.")), "sbp_verify_required")
  assert.equal(bitbankerErrorCode(err(400, { code: "ApplicationTemporaryUnavailable" })), "sbp_unavailable")
  assert.equal(bitbankerErrorCode(err(400, { code: "EmptyOrderbook" })), "sbp_unavailable")
  assert.equal(bitbankerErrorCode(err(429, {})), "sbp_unavailable")
  assert.equal(bitbankerErrorCode(err(503, null)), "sbp_unavailable")
})

test("a verified SBP client can be invoiced while the background check is still pending", () => {
  assert.equal(partnerSbpInvoiceBlockedReason({ is_verified_for_sbp: true, check_status: "pending" }), null)
  assert.equal(partnerSbpInvoiceBlockedReason({ is_verified_for_sbp: false, check_status: "pending" }), "verify")
  assert.equal(partnerSbpInvoiceBlockedReason({ is_verified_for_sbp: true, check_status: "passed" }), null)
})

test("sweep: reads back only pending or unconfirmed invoices and applies them like a webhook", async () => {
  process.env.BITBANKER_API_KEY = "k"
  const txs = [
    { gateway_payment_id: "inv_a", status: "pending", gateway_status: "pending" },
    { gateway_payment_id: "inv_b", status: "processing", gateway_status: "paid" },
    { gateway_payment_id: "inv_c", status: "processing", gateway_status: "converted" },
  ]
  const fetched: string[] = []
  const updates: Record<string, Record<string, unknown>> = {}
  const admin = {
    from: (table: string) => {
      const q: any = {
        select: () => q, eq: () => q, in: () => q, not: () => q, gte: () => q, order: () => q, limit: () => q,
        maybeSingle: async () => ({ data: table === "transactions" ? { transaction_id: "CIU-1", status: "pending", payment_provider: "bitbanker", total_amount: 1000 } : { sbp_payable_amount: 1000 }, error: null }),
        update: (patch: Record<string, unknown>) => ({ eq: async (_c: string, id: string) => { updates[`${table}:${id}`] = patch; return { error: null } } }),
        then: (res: (v: unknown) => unknown) => res({ data: txs, error: null }),
      }
      return q
    },
  } as any
  const result = await sweepBitbankerPayments(admin, 20, (async ({ id }: any) => { fetched.push(id); return { id, payed: true, payed_amount: 1000, sbp_info: { status: "captured" } } }) as any)
  assert.deepEqual(fetched.sort(), ["inv_a", "inv_b"])
  assert.equal(result.checked, 2)
})

// ---- market protection: the window is short and renewed only while today's market still covers the payout

import { windowDecision, renewRateWindows, RATE_WINDOW_MS, RATE_WINDOW_MAX_AGE_MS } from "../../lib/bitbanker/requote"

const T0 = Date.parse("2026-11-27T10:00:00Z")

test("window: renewed by ten minutes when today's USDT still covers the payout, never past 55 minutes of age", () => {
  const created = T0
  const base = { requiredUsdt: 10, createdAt: created }
  const first = windowDecision({ ...base, predictedUsdt: 10.05, now: created + 9 * 60_000 + 30_000, currentExpiry: created + 10 * 60_000 })
  assert.deepEqual(first, { extend: true, newExpiry: created + 9 * 60_000 + 30_000 + RATE_WINDOW_MS })
  // near the end of life the renewal is cut to 55 minutes
  const late = windowDecision({ ...base, predictedUsdt: 10, now: created + 50 * 60_000, currentExpiry: created + 50 * 60_000 + 20_000 })
  assert.deepEqual(late, { extend: true, newExpiry: created + RATE_WINDOW_MAX_AGE_MS })
  // no room left
  assert.deepEqual(windowDecision({ ...base, predictedUsdt: 10, now: created + 54 * 60_000 + 30_000, currentExpiry: created + RATE_WINDOW_MAX_AGE_MS }), { extend: false, reason: "no_room" })
})

test("window: a market move that leaves the payout short, or an unknown market, closes the window", () => {
  const input = { requiredUsdt: 10, createdAt: T0, now: T0 + 9 * 60_000, currentExpiry: T0 + 10 * 60_000 }
  assert.deepEqual(windowDecision({ ...input, predictedUsdt: 9.99 }), { extend: false, reason: "market_moved" })
  assert.deepEqual(windowDecision({ ...input, predictedUsdt: null }), { extend: false, reason: "unknown" })
  assert.deepEqual(windowDecision({ ...input, predictedUsdt: 10, requiredUsdt: null }), { extend: false, reason: "unknown" })
})

function windowAdmin(rows: Row[], quote: Row) {
  const updates: Row[] = []
  const admin = {
    from: (table: string) => {
      let result: any = table === "transactions" ? rows : quote
      const q: any = {
        select: () => q, eq: () => q, not: () => q, lte: () => q, gte: () => q, limit: () => q,
        maybeSingle: async () => ({ data: quote, error: null }),
        update: (patch: Row) => { updates.push(patch); const u: any = { eq: () => u, then: (r: any) => r({ error: null }) }; return u },
        then: (r: any) => r({ data: result, error: null }),
      }
      return q
    },
  } as any
  return { admin, updates }
}

test("renewRateWindows: extends a transfer whose payout is still covered, leaves one the market moved against, skips paid ones", async () => {
  process.env.BITBANKER_API_KEY = "k"
  const now = T0 + 9 * 60_000 + 30_000
  const row = (id: string, gateway: string | null = "pending") => ({ id, transaction_id: id, send_quote_id: "q", created_at: new Date(T0).toISOString(), rate_locked_until: new Date(T0 + 10 * 60_000).toISOString(), gateway_status: gateway })
  const quote = { invoice_base_b: 10000, receive_amount: 1600000, receive_currency: "NGN" }
  const deps = (usdt: number | null) => ({ predictUsdt: async () => usdt, deskRate: async () => 1600, now: () => now }) // 1,600,000 NGN at 1,600 = 1,000 USDT
  let f = windowAdmin([row("a")], quote)
  assert.deepEqual(await renewRateWindows(f.admin, deps(1000.5)), { checked: 1, extended: 1, declined: 0 })
  assert.equal(f.updates[0].rate_locked_until, new Date(now + RATE_WINDOW_MS).toISOString())
  f = windowAdmin([row("b")], quote)
  assert.deepEqual(await renewRateWindows(f.admin, deps(990)), { checked: 1, extended: 0, declined: 1 })
  assert.equal(f.updates.length, 0)
  f = windowAdmin([row("c", "paid"), row("d", "authorized")], quote)
  assert.deepEqual(await renewRateWindows(f.admin, deps(1000.5)), { checked: 0, extended: 0, declined: 0 })
  f = windowAdmin([row("e")], quote)
  assert.deepEqual(await renewRateWindows(f.admin, { ...deps(1000), predictUsdt: async () => { throw new Error("prediction down") } }), { checked: 1, extended: 0, declined: 1 })
  assert.equal(f.updates.length, 0)
})
