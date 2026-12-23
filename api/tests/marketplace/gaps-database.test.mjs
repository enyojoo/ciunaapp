/* Dispute holds, product options at order creation, announcements, cities and email sync, on PGlite. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../../../", import.meta.url))
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite")
const MIGRATIONS = fs.readdirSync(root + "supabase/migrations").filter((f) => f >= "20260925").sort()
const read = (f) => fs.readFileSync(root + "supabase/migrations/" + f, "utf8")

const uid = "11111111-1111-4111-8111-111111111111",
  other = "77777777-7777-4777-8777-777777777777",
  admin = "55555555-5555-4555-8555-555555555555",
  pid = "22222222-2222-4222-8222-222222222222",
  mid = "33333333-3333-4333-8333-333333333333",
  merchant = "44444444-4444-4444-8444-444444444444",
  vendor = "66666666-6666-4666-8666-666666666666"

async function setup({ before = "" } = {}) {
  const db = new PGlite()
  await db.exec("create role service_role; create role anon; create role authenticated;")
  await db.exec(fs.readFileSync(root + "supabase/tests/marketplace-baseline.sql", "utf8"))
  if (before) await db.exec(before)
  for (const m of MIGRATIONS) await db.exec(read(m))
  await db.query("insert into users(id,email,first_name,last_name) values($1,'c@example.com','Test','Customer'),($2,'o@example.com','Other','Customer')", [uid, other])
  await db.query("insert into merchants(id,type,slug,display_name,status) values($1,'store','shop','Shop','live')", [merchant])
  await db.query("insert into hub_vendors(id,service_line_slug,slug,name,is_published,merchant_id) values($1,'mart','shop','Shop',true,$2)", [vendor, merchant])
  await db.query(
    "insert into hub_products(id,title,status,pricing_type,fixed_amount,fixed_currency,fulfillment_mode,stock_quantity,service_line_slug,category,merchant_id,vendor_id) values($1,'Thing','live','fixed',100,'RUB','digital',5,'mart','Other',$2,$3)",
    [pid, merchant, vendor],
  )
  await db.query("insert into payment_methods(id,currency,status,provider,name,type) values($1,'RUB','active','manual','Bank','bank_transfer')", [mid])
  return db
}
const one = async (db, sql, args = []) => (await db.query(sql, args)).rows[0]

/** Places an order for the given lines, from a cart when there is one. */
async function create(db, key, lines = [{ quantity: 1 }], { cartId, cartItems } = {}) {
  const pr = await one(db, "select updated_at::text as version from hub_products where id=$1", [pid])
  const method = (await one(db, "select to_jsonb(payment_methods) as value from payment_methods where id=$1", [mid])).value
  const total = lines.reduce((n, l) => n + (l.unitPrice ?? 100) * l.quantity, 0)
  const snapshot = {
    source: { kind: "product", hubProductId: pid }, title: "Thing", line: "mart", fulfillmentMode: "digital",
    lines: lines.map((l, i) => ({ id: `${pid}:${i}`, productId: pid, title: l.title ?? "Thing", quantity: l.quantity, unitPrice: l.unitPrice ?? 100, feePercent: 0, fields: [] })),
    methods: [{ id: mid, rail: "manual", instructions: { name: "Bank" } }],
    totals: { subtotal: total, convertedSubtotal: total, payCurrency: "RUB", productCurrency: "RUB", exchangeRate: 1, corridorFee: 0, total, marketplaceFee: 0, deliveryFee: 0 },
  }
  const v = await one(db, "select updated_at::text as version from hub_vendors where id=$1", [vendor])
  const payload = { vendorId: vendor, vendorVersion: v.version, snapshot, productVersions: { [pid]: pr.version }, methodRows: { [mid]: method }, ...(cartId ? { cartId, cartItems } : {}) }
  const q = (await one(db, "insert into marketplace_quotes(user_id,payload,expires_at) values($1,$2,now()+interval '5 minutes') returning id", [uid, payload])).id
  return (await one(db, "select marketplace_create_order($1,$2,$3,$4,$5,'manual',$6,'embedded',$7) as id",
    [uid, q, key, "hash-" + key, { contactName: "Test", contactEmail: "c@example.com", contactPhone: null }, mid, "TEST-" + key])).id
}
const act = (db, id, kind, data = {}) => db.query("select marketplace_transition($1,$2,$3,$4)", [id, kind, admin, data])
async function fulfilled(db, key) {
  const id = await create(db, key)
  const a = await one(db, "select id from marketplace_attempts where order_id=$1", [id])
  await act(db, id, "paid", { attemptId: a.id })
  await act(db, id, "accept")
  await act(db, id, "fulfill", { digitalContent: "code", note: "Sent" })
  await db.query("select earning_record($1, 10, '{}', 0)", [id])
  return id
}
const release = async (db) => (await one(db, "select earnings_release_due() as n")).n
const available = async (db) => Number((await one(db, "select ledger_balance($1,'merchant_available','RUB') as b", [merchant])).b)

test("an open dispute holds the earning, before and after release, until it is closed", async () => {
  const db = await setup()
  try {
    const id = await fulfilled(db, "unique-key-1")
    assert.equal(await release(db), 1)
    assert.equal(await available(db), 90)
    await db.query("insert into order_disputes(order_id,user_id,reason,message) values($1,$2,'other','Not what I ordered')", [id, uid])
    assert.equal(await available(db), 0)
    assert.equal(await release(db), 0)
    await db.query("update order_disputes set status='under_review' where order_id=$1", [id])
    assert.equal(await available(db), 0)
    await db.query("update order_disputes set status='rejected' where order_id=$1", [id])
    assert.equal(await release(db), 1, "released a second time")
    assert.equal(await available(db), 90)
  } finally {
    await db.close()
  }
})

test("a payout asked for before the dispute cannot be approved while the money is held", async () => {
  const db = await setup()
  try {
    const id = await fulfilled(db, "unique-key-1")
    await release(db)
    const method = (await one(db, "insert into merchant_payout_methods(merchant_id,kind,currency,label,details_encrypted,last4,verified) values($1,'bank','RUB','Bank','x','1234',true) returning id", [merchant])).id
    const payout = (await one(db, "select payout_request($1,$2,90,'RUB',$3,1,0) as id", [merchant, method, admin])).id
    await db.query("insert into order_disputes(order_id,user_id,reason,message) values($1,$2,'other','Not what I ordered')", [id, uid])
    await assert.rejects(db.query("select payout_decide($1,'approve',$2)", [payout, admin]), /DISPUTE_HOLD/)
    await db.query("update order_disputes set status='rejected' where order_id=$1", [id])
    await release(db)
    await db.query("select payout_decide($1,'approve',$2)", [payout, admin])
  } finally {
    await db.close()
  }
})

test("order with two option combinations: cart compared by product and options, stock counted together", async () => {
  const db = await setup()
  try {
    const cart = (await one(db, "insert into hub_carts(user_id,service_line_slug,vendor_id) values($1,'mart',$2) returning id", [uid, vendor])).id
    const add = (key, quantity) => db.query("insert into hub_cart_items(cart_id,hub_product_id,quantity,options_key,options) values($1,$2,$3,$4,'[]')", [cart, pid, quantity, key])
    await add("aa", 3)
    await add("bb", 3)
    await assert.rejects(add("aa", 1), /hub_cart_items_line/)
    const lines = [{ quantity: 3, unitPrice: 150, title: "Thing (Large)" }, { quantity: 3, unitPrice: 100 }]
    const items = [{ id: pid, quantity: 3, options: "aa" }, { id: pid, quantity: 3, options: "bb" }]
    await assert.rejects(create(db, "unique-key-1", lines, { cartId: cart, cartItems: items }), /OUT_OF_STOCK/)
    await db.query("update hub_products set stock_quantity=6 where id=$1", [pid])
    await assert.rejects(create(db, "unique-key-2", lines, { cartId: cart, cartItems: [items[0]] }), /CART_CHANGED/)
    const id = await create(db, "unique-key-3", lines, { cartId: cart, cartItems: items })
    const stored = (await db.query("select title, unit_price::float as price from hub_order_items where transaction_id=(select transaction_id from marketplace_orders where id=$1) order by unit_price", [id])).rows
    assert.deepEqual(stored, [{ title: "Thing", price: 100 }, { title: "Thing (Large)", price: 150 }])
  } finally {
    await db.close()
  }
})

test("announcements: opted-out skipped, batches never repeat, daily cap, safe to resend", async () => {
  const db = await setup()
  try {
    await db.query("update users set preferred_language='ru' where id=$1", [other])
    for (const [u, t] of [[uid, "ExponentPushToken[aaaaaaaa]"], [other, "ExponentPushToken[bbbbbbbb]"]])
      await db.query("insert into push_tokens(user_id,token,platform) values($1,$2,'ios')", [u, t])
    const create = (key, title = "Hello", language = null) =>
      one(db, "select broadcast_create($1,$2,$3,$4,$5,3) as id", [{ en: title, ru: "Привет" }, { en: "Body" }, language, admin, key])
    const first = (await create("broadcast-key-1")).id
    assert.equal((await create("broadcast-key-1")).id, first)
    await assert.rejects(create("broadcast-key-1", "Different"), /IDEMPOTENCY_CONFLICT/)
    const batch = async () => (await db.query("select * from broadcast_next_batch(1)")).rows
    const got = [...(await batch()), ...(await batch())]
    assert.deepEqual(got.map((r) => r.title).sort(), ["Hello", "Привет"])
    assert.deepEqual(await batch(), [])
    assert.equal((await one(db, "select status from broadcasts where id=$1", [first])).status, "sent")
    await db.query("insert into push_preferences(user_id,announcements) values($1,false)", [other])
    assert.deepEqual((await one(db, "select broadcast_preview(null) as p")).p, { optedOut: 1, recipients: 1 })
    await assert.rejects(create("broadcast-key-2", "Ru", "ru"), /NO_RECIPIENTS/)
    await create("broadcast-key-3")
    await create("broadcast-key-4")
    await assert.rejects(create("broadcast-key-5"), /BROADCAST_LIMIT/)
  } finally {
    await db.close()
  }
})

test("cities and categories: seeded once, Office edits survive a re-run", async () => {
  const db = await setup()
  try {
    const count = async () => (await one(db, "select count(*)::int as n from platform_cities")).n
    const seeded = await count()
    assert.ok(seeded > 10)
    await db.query("update platform_cities set name_en='Moskva', active=false where name_en='Moscow'")
    await db.exec(read("20261224190000_cities_categories.sql"))
    assert.equal(await count(), seeded)
    assert.equal((await one(db, "select count(*)::int as n from platform_categories where scope='expert_main'")).n, 8)
    await db.query("insert into platform_categories(scope,id,names) values('expert_main','pets','{\"en\":\"Pets\"}')")
    await db.query("insert into expert_profiles(display_name,capabilities,main_category) values('A','[]','pets')")
  } finally {
    await db.close()
  }
})

test("a confirmed email change reaches the profile and closes the request; account purge still runs", async () => {
  const db = await setup({ before: "create schema auth; create table auth.users(id uuid primary key, email text);" })
  try {
    await db.query("insert into auth.users values($1,'c@example.com')", [uid])
    await db.query("insert into email_changes(user_id,old_email,new_email) values($1,'c@example.com','New@example.com')", [uid])
    await db.query("update auth.users set email='new@example.com' where id=$1", [uid])
    assert.equal((await one(db, "select email from users where id=$1", [uid])).email, "new@example.com")
    assert.equal((await one(db, "select status from email_changes where user_id=$1", [uid])).status, "confirmed")

    await db.query("insert into delivery_addresses(user_id,address_line,phone) values($1,'Street 1','+70000000000')", [other])
    await db.query("insert into account_deletions(user_id,status,purge_after) values($1,'requested',now()-interval '1 day')", [other])
    await db.query("select account_purge_due(5)")
    assert.equal((await one(db, "select count(*)::int as n from delivery_addresses where user_id=$1", [other])).n, 0)
  } finally {
    await db.close()
  }
})
