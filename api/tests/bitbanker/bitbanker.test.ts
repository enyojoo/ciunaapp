import test from "node:test"
import assert from "node:assert/strict"
import { attachFullSign, verifyFullSign, canonicalJson, newNonce } from "../../lib/bitbanker/signing"
import { sbpLimitError, mskPeriodStarts, EMPTY_SBP_USAGE } from "../../lib/bitbanker/sbp-limits"
import { readInvoiceOutcome, paidAmountMatches } from "../../lib/bitbanker/invoice-status"
import { bitbankerRequest, BitbankerApiError, isTransientBitbankerError } from "../../lib/bitbanker/client"
import { reconcileInvoice } from "../../lib/bitbanker/reconcile-payment"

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

test("SBP limits: one QR between 1,000 and 50,000; day, month, count and unpaid-streak rules", () => {
  assert.equal(sbpLimitError(50000, EMPTY_SBP_USAGE), null)
  assert.equal(sbpLimitError(50000.01, EMPTY_SBP_USAGE)?.code, "sbp_max_qr")
  assert.equal(sbpLimitError(20000, { ...EMPTY_SBP_USAGE, paidTodayAmount: 80000 }), null)
  assert.equal(sbpLimitError(20000.01, { ...EMPTY_SBP_USAGE, paidTodayAmount: 80000 })?.code, "sbp_daily_limit")
})

test("SBP limits: daily amount exactly at 100,000 passes, one kopeck over fails", () => {
  const usage = { ...EMPTY_SBP_USAGE, paidTodayAmount: 50000, paidTodayCount: 1 }
  assert.equal(sbpLimitError(50000, usage), null)
  assert.equal(sbpLimitError(50000.01, usage)?.code, "sbp_max_qr")
  assert.equal(sbpLimitError(40000, { ...usage, paidTodayAmount: 60000.01 })?.code, "sbp_daily_limit")
})

test("SBP limits: two paid today, four created today, three unpaid in a row, month total", () => {
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, paidTodayCount: 2 })?.code, "sbp_daily_limit")
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, createdToday: 4 })?.code, "sbp_daily_limit")
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, createdToday: 3 }), null)
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, unpaidStreak: 3 })?.code, "sbp_unpaid_block")
  assert.equal(sbpLimitError(2000, { ...EMPTY_SBP_USAGE, unpaidStreak: 2 }), null)
  assert.equal(sbpLimitError(1000, { ...EMPTY_SBP_USAGE, paidMonthAmount: 599000 }), null)
  assert.equal(sbpLimitError(1000.01, { ...EMPTY_SBP_USAGE, paidMonthAmount: 599000 })?.code, "sbp_monthly_limit")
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

function fakeAdmin(tx: Record<string, unknown>, payable = 1000) {
  const rows = { transactions: { ...tx }, attempts: { sbp_payable_amount: payable, status: "invoice_created" } }
  const chain = (table: "transactions" | "bitbanker_payment_attempts") => {
    const api: any = {
      select: () => api,
      eq: () => api,
      maybeSingle: async () => ({ data: table === "transactions" ? rows.transactions : rows.attempts, error: null }),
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

test("webhook: payment after the transfer was cancelled is flagged for refund", async () => {
  const f = fakeAdmin({ ...base, status: "cancelled" })
  assert.equal(await reconcileInvoice(f.admin, { id: "inv_1" }, (async () => invoice("captured", true, 1000)) as any), "paid_after_cancel")
  assert.equal(f.rows.transactions.status, "cancelled")
  assert.equal(f.rows.transactions.gateway_status, "paid_after_cancel")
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
