/* Dispute window, saved addresses, email change, product options, cities and announcements. No network or database. */
import test from "node:test"
import assert from "node:assert/strict"
import { completedAt, disputeWindow } from "../../lib/marketplace/disputes"
import { addressColumns, createAddress, deleteAddress } from "../../lib/account/addresses"
import { parseNewEmail, requestAuthEmailChange } from "../../lib/account/email-change"
import { OptionError, parseOptions, pickOptions } from "../../lib/product-options"
import { builtInCategories, cityPaused, loadCategories, loadCities } from "../../lib/platform-lists"
import { parseBroadcast, sendBroadcasts } from "../../lib/broadcasts"
import { categoryId, categoryNames, cityColumns } from "../../lib/office/lists"

const code = (c: string) => (e: any) => e.code === c

test("disputes: any time while in progress, then 14 days after completion", () => {
  const order = { payment_state: "paid", fulfillment_state: "fulfilled", updated_at: "2026-03-01T00:00:00Z", events: [{ kind: "fulfill", created_at: "2026-01-01T00:00:00Z" }] }
  assert.equal(completedAt(order), "2026-01-01T00:00:00Z")
  assert.equal(disputeWindow(order, Date.parse("2026-01-15T00:00:00Z")).eligible, true)
  assert.equal(disputeWindow(order, Date.parse("2026-01-15T00:00:01Z")).eligible, false)
  for (const s of ["accepted", "in_progress"]) assert.equal(disputeWindow({ ...order, fulfillment_state: s }, Date.parse("2027-01-01")).eligible, true)
  assert.equal(disputeWindow({ ...order, payment_state: "awaiting_payment" }).eligible, false)
  assert.equal(disputeWindow({ ...order, fulfillment_state: "cancelled" }).eligible, false)
})

test("saved addresses: validation, first one is the default, older table still works", async () => {
  assert.throws(() => addressColumns({ addressLine: "x", phone: "+70000000000" }), code("ADDRESS_REQUIRED"))
  assert.throws(() => addressColumns({ label: "a".repeat(41) }, true), code("ADDRESS_FIELD_TOO_LONG"))
  assert.deepEqual(addressColumns({ note: " " }, true), { note: null })

  const inserted: any[] = []
  const db: any = {
    from: () => {
      let row: any
      const q: any = {
        select: () => q, eq: () => q, neq: () => q, order: () => q,
        insert: (r: any) => ((row = r), inserted.push(r), q),
        update: () => q,
        delete: () => q,
        single: async () => ("is_default" in row ? { data: null, error: { code: "PGRST204", message: "no column" } } : { data: { id: "a1", ...row }, error: null }),
        then: (ok: any) => ok({ data: [], error: null }),
      }
      return q
    },
  }
  const made = await createAddress("u1", { addressLine: "Tverskaya 1", phone: "+70000000000", label: "Home" }, db)
  assert.equal(inserted[0].is_default, true)
  assert.equal("label" in inserted[1], false)
  assert.equal(made.addressLine, "Tverskaya 1")
  await assert.rejects(deleteAddress("u1", "missing", db), code("ADDRESS_NOT_FOUND"))
})

test("email change: validated, sent with the customer's own token, provider refusals mapped", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://auth.invalid"
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test"
  assert.equal(parseNewEmail(" New@Example.com ", "old@example.com"), "new@example.com")
  assert.throws(() => parseNewEmail("nope", "old@example.com"), code("EMAIL_INVALID"))
  assert.throws(() => parseNewEmail("OLD@example.com", "old@example.com"), code("EMAIL_UNCHANGED"))
  let seen: any
  const ok = (async (url: string, init: any) => ((seen = { url, init }), new Response("{}", { status: 200 }))) as never
  await requestAuthEmailChange("user-token", "new@example.com", "https://app.invalid/profile", ok)
  assert.equal(seen.init.method, "PUT")
  assert.equal(seen.init.headers.Authorization, "Bearer user-token")
  assert.match(seen.url, /\/auth\/v1\/user\?redirect_to=https%3A%2F%2Fapp\.invalid%2Fprofile$/)
  const taken = (async () => new Response(JSON.stringify({ error_code: "email_exists" }), { status: 422 })) as never
  await assert.rejects(requestAuthEmailChange("t", "a@b.co", "https://app.invalid", taken), code("EMAIL_IN_USE"))
})

test("product options: seller input checked, picks priced from the stored product", () => {
  const groups = parseOptions([
    { id: "size", name: "Size", required: true, choices: [{ id: "s", name: "Small" }, { id: "l", name: "Large", priceDelta: 50 }] },
    { id: "extra", name: "Extras", max: 2, choices: [{ id: "c", name: "Cheese", priceDelta: 20 }, { id: "e", name: "Egg", priceDelta: 30, available: false }] },
  ], 100)
  assert.throws(() => parseOptions([{ name: "x", choices: [{ name: "free", priceDelta: -100 }] , required: true }], 100), OptionError)
  assert.throws(() => parseOptions(groups, null), OptionError)
  const a = pickOptions(groups, [{ groupId: "extra", choiceIds: ["c"] }, { groupId: "size", choiceIds: ["l"] }])
  const b = pickOptions(groups, [{ groupId: "size", choiceIds: ["l"] }, { groupId: "extra", choiceIds: ["c", "c"] }])
  assert.equal(a.delta, 70)
  assert.equal(a.key, b.key)
  assert.throws(() => pickOptions(groups, []), code("OPTION_REQUIRED"))
  assert.throws(() => pickOptions(groups, [{ groupId: "size", choiceIds: ["s"] }, { groupId: "extra", choiceIds: ["e"] }]), code("OPTION_UNAVAILABLE"))
  assert.throws(() => pickOptions(groups, [{ groupId: "size", choiceIds: ["gone"] }]), code("OPTION_UNAVAILABLE"))
  assert.throws(() => pickOptions(groups, [{ groupId: "size", choiceIds: ["s", "l"] }]), code("OPTIONS_INVALID"))
})

test("cities and categories: built-in lists until Office manages them; paused cities are recognised", async () => {
  const missing: any = { from: () => { const q: any = { select: () => q, eq: () => q, order: () => q, then: (ok: any) => ok({ data: null, error: { code: "PGRST205", message: "no table" } }) }; return q } }
  const { cities, managed } = await loadCities(missing)
  assert.equal(managed, false)
  assert.ok(cities.length > 10)
  assert.deepEqual((await loadCategories("food_menu", missing)).categories, builtInCategories("food_menu"))
  const paused = cities.map((c) => (c.nameEn === "Moscow" ? { ...c, active: false } : c))
  assert.equal(cityPaused("Москва", paused), true)
  assert.equal(cityPaused("moscow", paused), true)
  assert.equal(cityPaused("Kazan", paused), false)
  assert.equal(cityColumns({ active: false }, true).active, false)
  assert.equal(categoryId("expert_main", "", "Pet care"), "pet-care")
  assert.equal(categoryId("food_menu", "", "Ice cream"), "Ice cream")
  assert.throws(() => categoryNames({ ru: "Еда" }), code("CATEGORY_NAME_REQUIRED"))
})

test("announcements: English required; the sender does nothing before its SQL and pushes each recipient once", async () => {
  const good = { title: { en: "Hi" }, body: { en: "There", ru: "Тут" }, idempotencyKey: "key-12345" }
  assert.equal(parseBroadcast(good).language, null)
  assert.throws(() => parseBroadcast({ ...good, title: { ru: "x" } }), code("TITLE_REQUIRED"))
  assert.throws(() => parseBroadcast({ ...good, audience: { language: "de" } }), code("LANGUAGE_INVALID"))
  const calls: string[] = []
  const none: any = { rpc: async () => ({ data: null, error: { code: "PGRST202", message: "missing" } }) }
  assert.deepEqual(await sendBroadcasts(none, (async () => 1) as never), { claimed: 0, sent: 0 })
  const some: any = { rpc: async (name: string) => (calls.push(name), { data: name === "broadcast_next_batch" ? [{ broadcast_id: "b", user_id: "u1", title: "Hi", body: "There" }, { broadcast_id: "b", user_id: "u2", title: "Hi", body: "There" }] : null, error: null }) }
  assert.deepEqual(await sendBroadcasts(some, (async (id: string, _p: unknown, category: string) => (assert.equal(category, "announcements"), id === "u1" ? 2 : 0)) as never), { claimed: 2, sent: 1 })
  assert.deepEqual(calls, ["broadcast_next_batch", "broadcast_delivered"])
})
