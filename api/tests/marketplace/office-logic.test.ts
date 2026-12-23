import assert from "node:assert/strict"
import { afterEach, test } from "node:test"
import { listingReviewMode, resetListingGateCache, visibleListings, statusPasses } from "../../lib/listing-gate"
import { ruleApplies, mergeRequirements } from "../../lib/merchant/kyb-lines"
import { buildSellerProduct } from "../../lib/merchant/products"
import { OPERATIONS } from "../../lib/office/changes"
import { createRefundService } from "../../lib/marketplace/refunds"

const fakeDb = (marker: unknown, error: unknown = null, rows: unknown[] = []) => ({
  from: (table: string) => {
    const q: any = {
      select: () => q,
      eq: () => q,
      in: async () => ({ data: rows, error: null }),
      maybeSingle: async () => ({ data: table === "marketplace_settings" ? marker : null, error }),
    }
    return q
  },
})

afterEach(() => {
  resetListingGateCache()
  delete process.env.YOOKASSA_REFUNDS_ENABLED
})

test("listing gate: before the SQL only rejected listings are hidden, after it only approved ones show", async () => {
  const rows = [{ id: "a", review_status: "approved" }, { id: "p", review_status: "pending" }, { id: "r", review_status: "rejected" }]
  const ids = async (db: any) => (await visibleListings(db, "hub_products", rows)).map((r) => r.id)
  assert.deepEqual(await ids(fakeDb(null)), ["a", "p"])
  resetListingGateCache()
  assert.deepEqual(await ids(fakeDb({ value: {} })), ["a"])
  resetListingGateCache()
  assert.deepEqual(await ids(fakeDb(null, { code: "42P01", message: 'relation "marketplace_settings" does not exist' })), ["a", "p", "r"])
  assert.equal(statusPasses(undefined, "strict"), false)
})

test("listing gate: looks the status up for rows selected without it; a database fault is not cached", async () => {
  const db = fakeDb({ value: {} }, null, [{ id: "a", review_status: "approved" }, { id: "p", review_status: "pending" }])
  assert.deepEqual(await visibleListings(db, "hub_products", [{ id: "a" }, { id: "p" }]), [{ id: "a" }])
  resetListingGateCache()
  assert.equal(await listingReviewMode(fakeDb(null, { message: "timeout" })), "rejected_only")
  assert.equal(await listingReviewMode(fakeDb({ value: {} })), "strict")
})

test("Food and Mart rules never reach merchants who signed up earlier or were approved", () => {
  const rule = { country: "*", service_line: "food", tier: 1, active: true, applies_from: "2026-12-24T00:00:00Z", requirements: { documents: [{ kind: "food_safety_certificate" }] } }
  const m = { id: "m", type: "store", country: "RU", approved_at: null, created_at: "2026-12-25T00:00:00Z" }
  assert.equal(ruleApplies(rule, m), true)
  assert.equal(ruleApplies(rule, { ...m, created_at: "2026-12-01T00:00:00Z" }), false)
  assert.equal(ruleApplies(rule, { ...m, approved_at: "2026-12-26T00:00:00Z" }), false)
  assert.equal(ruleApplies(rule, { ...m, type: "expert" }), false)
  assert.equal(ruleApplies({ ...rule, active: false }, m), false)
  const merged: any = mergeRequirements({ requirements: { fields: [], documents: [{ kind: "identity" }] } }, rule)
  assert.deepEqual(merged.requirements.documents.map((d: any) => d.kind), ["identity", "food_safety_certificate"])
})

test("seller can offer a customer-enters-amount item", () => {
  const merchant: any = { id: "m1", default_currency: "RUB" }
  const vendor = { id: "v1", service_line_slug: "food" }
  const row: any = buildSellerProduct({ title: "Catering deposit", category: "Meals", pricing_type: "user_input", funded_min: 100, funded_max: 5000 }, merchant, vendor, null)
  assert.deepEqual([row.pricing_type, row.funded_min, row.funded_max, row.default_input_currency, row.fixed_amount], ["user_input", 100, 5000, "RUB", null])
  assert.equal((buildSellerProduct({ stock_quantity: 2 }, merchant, vendor, row) as any).pricing_type, "user_input")
  const back: any = buildSellerProduct({ pricing_type: "fixed", list_price: 300 }, merchant, vendor, row)
  assert.deepEqual([back.pricing_type, back.fixed_amount, back.funded_min, back.default_input_currency], ["fixed", 300, null, "USD"])
  assert.throws(() => buildSellerProduct({ title: "Deposit", category: "Meals", pricing_type: "user_input", funded_min: 100, funded_max: 50 }, merchant, vendor, null), /AMOUNT_LIMITS_REQUIRED/)
})

test("money changes are validated before they are applied or parked", () => {
  assert.throws(() => OPERATIONS["exchange_rates.upsert"].validate({ rates: [{ from_currency: "RUB", to_currency: "NGN", rate: 0 }] }), /RATE_INVALID/)
  assert.throws(() => OPERATIONS["payment_method.create"].validate({ currency: "RUB", name: "" }), /PAYMENT_METHOD_INVALID/)
  const { payload } = OPERATIONS["payment_method.update"].validate({ id: "11111111-1111-4111-8111-111111111111", status: "inactive", created_by: "x" })
  assert.deepEqual(payload.patch, { status: "inactive" })
})

/* provider refunds, with a fake gateway and database */
function refundWorld(remoteStatus: string, existing: unknown[] = []) {
  const calls: { path: string; key?: string }[] = []
  const transitions: unknown[] = []
  const rows: Record<string, any> = {
    marketplace_refunds: { id: "ref-1", state: "pending", amount: "25.00", currency: "RUB", payment_attempt_id: "att-1" },
    marketplace_attempts: { rail: "yookassa", provider_id: "pay-1" },
  }
  const db: any = () => ({
    from: (table: string) => {
      const q: any = { select: () => q, eq: () => q, update: () => q, maybeSingle: async () => ({ data: rows[table], error: null }), then: (ok: any) => ok({ error: null }) }
      return q
    },
  })
  const provider = async (path: string, init: any = {}) => {
    calls.push({ path, key: init.headers?.["Idempotence-Key"] })
    if (path.startsWith("/refunds?")) return { items: existing }
    return { id: "yk-1", payment_id: "pay-1", status: remoteStatus, amount: { value: "25.00", currency: "RUB" } }
  }
  const run = createRefundService({ db, provider, transition: async (...args: unknown[]) => void transitions.push(args) })
  return { run: () => run("order-1", "ref-1", "admin-1"), calls, transitions }
}

test("provider refunds are off by default and make no call", async () => {
  const w = refundWorld("succeeded")
  await assert.rejects(w.run(), /PROVIDER_REFUNDS_DISABLED/)
  assert.equal(w.calls.length, 0)
})

test("provider refund uses the refund id as idempotency key and completes only on success", async () => {
  process.env.YOOKASSA_REFUNDS_ENABLED = "true"
  const ok = refundWorld("succeeded")
  assert.equal((await ok.run()).state, "completed")
  assert.equal(ok.calls[1].key, "ref-1")
  assert.equal(ok.transitions.length, 1)
  const waiting = refundWorld("pending")
  assert.equal((await waiting.run()).state, "pending")
  assert.equal(waiting.transitions.length, 0)
  const declined = refundWorld("canceled")
  await assert.rejects(declined.run(), /REFUND_DECLINED/)
})

test("a provider refund that already exists is not sent again", async () => {
  process.env.YOOKASSA_REFUNDS_ENABLED = "true"
  const w = refundWorld("succeeded", [{ id: "yk-0", payment_id: "pay-1", status: "succeeded", description: "refund:ref-1", amount: { value: "25.00", currency: "RUB" } }])
  assert.equal((await w.run()).providerRefundId, "yk-0")
  assert.equal(w.calls.filter((c) => c.path === "/refunds").length, 0)
})
