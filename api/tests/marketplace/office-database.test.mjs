import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../../../", import.meta.url))
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite")
const MIGRATIONS = fs.readdirSync(root + "supabase/migrations").filter((f) => f >= "20260925").sort()
const GATE = "20261224100000_listing_review_gate.sql"
const read = (f) => fs.readFileSync(root + "supabase/migrations/" + f, "utf8")

const uid = "11111111-1111-4111-8111-111111111111",
  admin = "55555555-5555-4555-8555-555555555555",
  pid = "22222222-2222-4222-8222-222222222222",
  mid = "33333333-3333-4333-8333-333333333333",
  merchant = "44444444-4444-4444-8444-444444444444",
  vendor = "66666666-6666-4666-8666-666666666666"

async function setup({ until, withMerchant = true } = {}) {
  const db = new PGlite()
  await db.exec("create role service_role; create role anon; create role authenticated;")
  await db.exec(fs.readFileSync(root + "supabase/tests/marketplace-baseline.sql", "utf8"))
  for (const m of MIGRATIONS.filter((f) => !until || f < until)) await db.exec(read(m))
  await db.query("insert into users(id,email,first_name,last_name) values($1,'c@example.com','Test','Customer'),($2,'a@example.com','Office','Admin')", [uid, admin])
  if (withMerchant) await db.query("insert into merchants(id,type,slug,display_name,status) values($1,'store','shop','Shop','live')", [merchant])
  if (withMerchant) await db.query("insert into hub_vendors(id,service_line_slug,slug,name,is_published,merchant_id) values($1,'mart','shop','Shop',true,$2)", [vendor, merchant])
  await db.query(
    "insert into hub_products(id,title,status,pricing_type,fixed_amount,fixed_currency,fulfillment_mode,stock_quantity,service_line_slug,category,merchant_id) values($1,'Thing','live','fixed',100,'RUB','digital',20,'mart','Other',$2)",
    [pid, withMerchant ? merchant : null],
  )
  await db.query("insert into payment_methods(id,currency,status,provider,name,type) values($1,'RUB','active','manual','Bank','bank_transfer')", [mid])
  return db
}

async function create(db, key = "unique-key-1") {
  const pr = (await db.query("select *,updated_at::text as version from hub_products where id=$1", [pid])).rows[0]
  const method = (await db.query("select to_jsonb(payment_methods) as value from payment_methods where id=$1", [mid])).rows[0].value
  const snapshot = {
    source: { kind: "product", hubProductId: pid }, title: "Thing", line: "mart", fulfillmentMode: "digital",
    lines: [{ id: pid, productId: pid, title: "Thing", quantity: 1, unitPrice: 100, feePercent: 0, fields: [] }],
    methods: [{ id: mid, rail: "manual", instructions: { name: "Bank" } }],
    totals: { subtotal: 100, convertedSubtotal: 100, payCurrency: "RUB", productCurrency: "RUB", exchangeRate: 1, corridorFee: 0, total: 100, marketplaceFee: 0, deliveryFee: 0 },
  }
  const v = (await db.query("select updated_at::text as version from hub_vendors where id=$1", [vendor])).rows[0]
  const q = (await db.query("insert into marketplace_quotes(user_id,payload,expires_at) values($1,$2,now()+interval '5 minutes') returning id",
    [uid, { vendorId: vendor, vendorVersion: v.version, snapshot, productVersions: { [pid]: pr.version }, methodRows: { [mid]: method } }])).rows[0].id
  return (await db.query("select marketplace_create_order($1,$2,$3,$4,$5,'manual',$6,'embedded',$7) as id",
    [uid, q, key, "hash-" + key, { contactName: "Test", contactEmail: "c@example.com", contactPhone: null }, mid, "TEST-" + key])).rows[0].id
}
const act = (db, id, kind, data = {}) => db.query("select marketplace_transition($1,$2,$3,$4)", [id, kind, admin, data])
const one = async (db, sql, args = []) => (await db.query(sql, args)).rows[0]
async function paidAndAccepted(db, key) {
  const id = await create(db, key)
  const a = await one(db, "select id from marketplace_attempts where order_id=$1", [id])
  await act(db, id, "paid", { attemptId: a.id })
  await act(db, id, "accept")
  return id
}
const refund = (db, id, amount, { cancel = false, key = "office-key-1", recover = true } = {}) =>
  one(db, "select marketplace_office_refund($1,$2,$3,'Item arrived broken',$4,$5,$6) as id", [id, admin, amount, cancel, key, recover])
const balances = async (db) => {
  const rows = (await db.query("select a.kind, sum(e.amount)::float as total from ledger_entries e join ledger_accounts a on a.id=e.account_id group by a.kind")).rows
  return Object.fromEntries(rows.map((r) => [r.kind, r.total]))
}

test("listing gate: backfills live listings once, leaves rejected ones, and blocks unapproved orders", async () => {
  const db = await setup({ until: GATE })
  try {
    await db.query("update hub_products set review_status='pending' where id=$1", [pid])
    const rejected = (await one(db, "insert into hub_products(title,status,pricing_type,service_line_slug,category,review_status) values('No','live','fixed','mart','Other','rejected') returning id")).id
    await db.exec(read(GATE))
    assert.equal((await one(db, "select review_status from hub_products where id=$1", [pid])).review_status, "approved")
    assert.equal((await one(db, "select review_status from hub_products where id=$1", [rejected])).review_status, "rejected")
    assert.ok(await one(db, "select 1 from marketplace_settings where key='listing_review_gate'"))

    // running the file again must not approve something now waiting for review
    await db.query("update hub_products set review_status='pending' where id=$1", [pid])
    await db.exec(read(GATE))
    assert.equal((await one(db, "select review_status from hub_products where id=$1", [pid])).review_status, "pending")
    await assert.rejects(create(db), /CATALOG_UNAVAILABLE/)
    await db.query("update hub_products set review_status='approved' where id=$1", [pid])
    assert.ok(await create(db))
  } finally {
    await db.close()
  }
})

test("office refund: partial then cancel, idempotent, never more than paid, earnings and ledger follow", async () => {
  const db = await setup()
  try {
    const id = await paidAndAccepted(db, "unique-key-1")
    await act(db, id, "fulfill", { digitalContent: "code-1", note: "Sent" })
    await db.query("select earning_record($1, 10, '{}', 7)", [id])
    assert.equal(Number((await one(db, "select net from merchant_earnings where order_id=$1", [id])).net), 90)

    const first = await refund(db, id, 25)
    assert.ok(first.id)
    assert.equal((await refund(db, id, 25)).id, first.id, "same key, same refund")
    await assert.rejects(refund(db, id, 30), /IDEMPOTENCY_CONFLICT/)
    await assert.rejects(refund(db, id, 80, { key: "office-key-2" }), /REFUND_EXCEEDS_PAID/)
    let e = await one(db, "select * from merchant_earnings where order_id=$1", [id])
    assert.equal(Number(e.net), 67.5)
    assert.equal(Number(e.commission), 7.5)
    assert.equal(Number(e.subtotal) + Number(e.delivery_fee) - Number(e.commission), Number(e.net))
    assert.equal((await one(db, "select payment_state from marketplace_orders where id=$1", [id])).payment_state, "paid")
    // recording the money as returned uses the existing action
    await act(db, id, "refund", { refundId: first.id, amount: 25, currency: "RUB", reference: "bank-1" })

    await refund(db, id, 75, { cancel: true, key: "office-key-3" })
    const o = await one(db, "select payment_state,fulfillment_state from marketplace_orders where id=$1", [id])
    assert.deepEqual([o.payment_state, o.fulfillment_state], ["refund_pending", "cancelled"])
    e = await one(db, "select status from merchant_earnings where order_id=$1", [id])
    assert.equal(e.status, "reversed")
    assert.deepEqual(Object.values(await balances(db)).filter((v) => Math.abs(v) > 0.001), [], "nothing left owed to anyone")
    const last = await one(db, "select id from marketplace_refunds where request_key='office-key-3'")
    await act(db, id, "refund", { refundId: last.id, amount: 75, currency: "RUB", reference: "bank-2" })
    assert.equal((await one(db, "select payment_state from marketplace_orders where id=$1", [id])).payment_state, "refunded")
    await assert.rejects(refund(db, id, 1, { key: "office-key-4" }), /REFUND_EXCEEDS_PAID/)
  } finally {
    await db.close()
  }
})

test("office refund before fulfilment comes off the earning when it is recorded; unpaid orders are refused", async () => {
  const db = await setup()
  try {
    const unpaid = await create(db, "unique-key-0")
    await assert.rejects(refund(db, unpaid, 1), /INVALID_TRANSITION/)
    const id = await paidAndAccepted(db, "unique-key-1")
    await assert.rejects(one(db, "select marketplace_office_refund($1,$2,0,'no',true,'office-key-9')", [id, admin]), /REASON_REQUIRED/)
    await refund(db, id, 50)
    await act(db, id, "fulfill", { digitalContent: "code-1", note: "Sent" })
    await db.query("select earning_record($1, 10, '{}', 7)", [id])
    assert.equal(Number((await one(db, "select net from merchant_earnings where order_id=$1", [id])).net), 45)
    assert.equal((await balances(db)).merchant_pending, 45)

    const second = await paidAndAccepted(db, "unique-key-2")
    await refund(db, second, 0, { cancel: true, key: "cancel-only-1" })
    await refund(db, second, 0, { cancel: true, key: "cancel-only-1" })
    assert.equal((await one(db, "select fulfillment_state from marketplace_orders where id=$1", [second])).fulfillment_state, "cancelled")
    // money kept after a cancel-only can still be refunded later
    assert.ok((await refund(db, second, 100, { key: "later-refund-1" })).id)
  } finally {
    await db.close()
  }
})

test("disputes: one open per order; approvals: nobody approves their own change", async () => {
  const db = await setup()
  try {
    const id = await paidAndAccepted(db, "unique-key-1")
    const insert = () => db.query("insert into order_disputes(order_id,user_id,reason,message) values($1,$2,'other','Not what I ordered')", [id, uid])
    await insert()
    await assert.rejects(insert(), /order_disputes_one_open/)
    await db.query("update order_disputes set status='resolved' where order_id=$1", [id])
    await insert()
    await assert.rejects(
      db.query("insert into office_change_requests(kind,permission,payload,summary,status,requested_by,decided_by) values('x','rates.manage','{}','s','approved',$1,$1)", [admin]),
      /check constraint/,
    )
  } finally {
    await db.close()
  }
})

test("office reschedule moves the slot, the booking and the order together; unapproved services cannot be booked", async () => {
  const db = await setup()
  try {
    const id = await paidAndAccepted(db, "unique-key-1")
    const profile = (await one(db, "insert into expert_profiles(display_name,capabilities,is_published) values('E','{}',true) returning id")).id
    const service = (await one(db, "insert into expert_services(expert_profile_id,title,is_published,review_status) values($1,'Call',true,'approved') returning id", [profile])).id
    const slot = (days) => one(db, "insert into expert_service_slots(expert_service_id,slot_start,slot_end) values($1, now()+make_interval(days=>$2::int), now()+make_interval(days=>$2::int, hours=>1)) returning id", [service, days])
    const first = (await slot(2)).id, second = (await slot(3)).id
    await db.query("update marketplace_orders set line='experts' where id=$1", [id])
    await db.query("update expert_service_slots set status='booked' where id=$1", [first])
    await db.query("insert into marketplace_reservations(order_id,slot_id,quantity,state,expires_at) values($1,$2,1,'consumed',now())", [id, first])

    await db.query("select marketplace_office_reschedule($1,$2,$3,'Expert asked to move')", [id, admin, second])
    const status = async (s) => (await one(db, "select status from expert_service_slots where id=$1", [s])).status
    assert.deepEqual([await status(first), await status(second)], ["available", "booked"])
    assert.equal((await one(db, "select slot_id from marketplace_reservations where order_id=$1 and slot_id is not null", [id])).slot_id, second)
    assert.ok((await one(db, "select snapshot->>'slotStart' as s from marketplace_orders where id=$1", [id])).s)

    await db.query("update expert_services set review_status='pending' where id=$1", [service])
    await assert.rejects(db.query("insert into marketplace_reservations(order_id,slot_id,quantity,state,expires_at) values($1,$2,1,'held',now())", [id, first]), /CATALOG_UNAVAILABLE/)
  } finally {
    await db.close()
  }
})
