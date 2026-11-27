import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"
const root = fileURLToPath(new URL("../../../", import.meta.url))
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite")
const uid = "11111111-1111-4111-8111-111111111111",
  pid = "22222222-2222-4222-8222-222222222222",
  mid = "33333333-3333-4333-8333-333333333333",
  vid = "44444444-4444-4444-8444-444444444444",
  point = "55555555-5555-4555-8555-555555555555"
const sql = (name) => fs.readFileSync(root + "supabase/migrations/" + name, "utf8")

/** Base lifecycle plus the pickup migration. `legacy` adds a vendor with the old single pickup location before the migration runs. */
async function setup({ capacity = 2, schedule = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, [{ open: "00:00", close: "24:00" }]])), legacy = false } = {}) {
  const db = new PGlite()
  await db.exec(fs.readFileSync(root + "supabase/tests/marketplace-baseline.sql", "utf8"))
  for (const f of [
    "20260925090000_marketplace_lifecycle.sql",
    "20260925143000_marketplace_notify_gate.sql",
    "20260925152000_marketplace_cancel_restore_cart.sql",
  ])
    await db.exec(sql(f))
  await db.query("insert into users(id,email,first_name,last_name) values($1,$2,'Test','Customer')", [uid, "test@example.com"])
  await db.query(
    "insert into hub_vendors(id,service_line_slug,name,slug,is_published,pickup_location,pickup_hours) values($1,'food','Mama T''s Kitchen','mama-t',true,$2,$3)",
    [vid, legacy ? "Tverskaya 12, Moscow" : null, legacy ? "Mon-Sat 10:00-20:00" : null],
  )
  await db.query(
    "insert into hub_products(id,title,status,pricing_type,fixed_amount,fixed_currency,fulfillment_mode,stock_quantity,service_line_slug,category,vendor_id) values($1,'Jollof rice','live','fixed',100,'RUB','pickup',100,'food','x',$2)",
    [pid, vid],
  )
  await db.query("insert into payment_methods(id,currency,status,provider,name,type) values($1,'RUB','active','manual','Bank','bank_transfer')", [mid])
  // Stand-ins for what the full schema provides: the merchant column and the seller alert function the nudge calls.
  await db.exec(`alter table marketplace_orders add column if not exists merchant_id uuid;
    create table notified(kind text, payload jsonb, dedupe text);
    create function seller_notify(p_merchant uuid, p_kind text, p_payload jsonb, p_dedupe text) returns integer language plpgsql as $$ begin insert into notified values(p_kind,p_payload,p_dedupe); return 1; end $$;`)
  await db.exec(sql("20261117100000_pickup_and_delivery_requests.sql"))
  if (!legacy)
    await db.query(
      "insert into vendor_pickup_points(id,vendor_id,name,address,schedule,capacity,prep_minutes) values($1,$2,'Tverskaya 12','Tverskaya 12, Moscow',$3,$4,15)",
      [point, vid, schedule, capacity],
    )
  return db
}
// One slot has one fixed start time for the whole test file, rounded up to the 30-minute slot grid (the point's slot length), so two orders for "the same slot" really match.
const fixed = new Map()
const iso = (mins) => {
  if (!fixed.has(mins)) fixed.set(mins, new Date(Math.ceil((Date.now() + mins * 60000) / 1800000) * 1800000).toISOString())
  return fixed.get(mins)
}
async function create(db, key, { mode = "pickup", slotMins, pointId = point, flag = false } = {}) {
  if (flag) await db.query("update hub_vendors set delivery_requests_enabled=true where id=$1", [vid])
  const pr = (await db.query("select updated_at::text as v from hub_products where id=$1", [pid])).rows[0]
  const ven = (await db.query("select updated_at::text as v from hub_vendors where id=$1", [vid])).rows[0]
  const method = (await db.query("select to_jsonb(payment_methods) as value from payment_methods where id=$1", [mid])).rows[0].value
  const start = slotMins == null ? null : iso(slotMins)
  const snap = {
    source: { kind: "product", hubProductId: pid },
    title: "Jollof rice",
    line: "food",
    fulfillmentMode: mode,
    lines: [{ id: pid, productId: pid, title: "Jollof rice", quantity: 1, unitPrice: 100, feePercent: 0, fields: [] }],
    methods: [{ id: mid, rail: "manual", instructions: { name: "Bank" } }],
    totals: { subtotal: 100, convertedSubtotal: 100, payCurrency: "RUB", productCurrency: "RUB", exchangeRate: 1, corridorFee: 0, total: 100, marketplaceFee: 0, deliveryFee: 0 },
    ...(mode === "pickup" ? { pickupPointId: pointId } : {}),
    ...(start ? { pickupSlotStart: start, pickupSlotEnd: new Date(Date.parse(start) + 30 * 60000).toISOString() } : {}),
  }
  const payload = { snapshot: snap, productVersions: { [pid]: pr.v }, methodRows: { [mid]: method }, vendorId: vid, vendorVersion: ven.v }
  const q = (await db.query("insert into marketplace_quotes(user_id,payload,expires_at) values($1,$2,now()+interval '5 minutes') returning id", [uid, payload])).rows[0].id
  const contact = { contactName: "Test", contactEmail: "test@example.com", contactPhone: null, deliveryAddressLine: mode === "delivery_request" ? "Arbat 7, Moscow" : null }
  return (await db.query("select marketplace_create_order($1,$2,$3,$4,$5,'manual',$6,'embedded',$7) as id", [uid, q, key, "hash-" + key, contact, mid, "T-" + key])).rows[0].id
}
const act = (db, id, kind, data = {}) => db.query("select marketplace_transition($1,$2,$3,$4)", [id, kind, uid, data])
const order = async (db, id) => (await db.query("select * from marketplace_orders where id=$1", [id])).rows[0]
async function paidAndAccepted(db, id) {
  const a = (await db.query("select id from marketplace_attempts where order_id=$1", [id])).rows[0]
  await act(db, id, "paid", { attemptId: a.id })
  await act(db, id, "accept")
}

test("backfill: a store with the old pickup location gets one point with text hours and no schedule", async () => {
  const db = await setup({ legacy: true })
  try {
    const rows = (await db.query("select * from vendor_pickup_points")).rows
    assert.equal(rows.length, 1)
    assert.equal(rows[0].address, "Tverskaya 12, Moscow")
    assert.equal(rows[0].hours_text, "Mon-Sat 10:00-20:00")
    assert.deepEqual(rows[0].schedule, {})
    // No schedule means no slot step: an order without a slot is accepted and gets a code.
    const id = await create(db, "legacy-1", { pointId: rows[0].id })
    const o = await order(db, id)
    assert.match(o.pickup_code, /^[0-9]{4}$/)
    assert.equal(o.pickup_slot_start, null)
  } finally {
    await db.close()
  }
})

test("pickup order stores the point, slot and a four-digit code; a scheduled point needs a slot", async () => {
  const db = await setup()
  try {
    await assert.rejects(create(db, "no-slot"), /SLOT_REQUIRED/)
    const id = await create(db, "k1", { slotMins: 120 })
    const o = await order(db, id)
    assert.equal(o.fulfillment_mode, "pickup")
    assert.equal(o.pickup_point_id, point)
    assert.ok(o.pickup_slot_start)
    assert.match(o.pickup_code, /^[0-9]{4}$/)
    await assert.rejects(create(db, "too-soon", { slotMins: -30 }), /SLOT_UNAVAILABLE/)
    await assert.rejects(create(db, "bad-point", { slotMins: 120, pointId: "66666666-6666-4666-8666-666666666666" }), /PICKUP_UNAVAILABLE/)
    await db.query("update vendor_pickup_points set active=false where id=$1", [point])
    await assert.rejects(create(db, "inactive", { slotMins: 120 }), /PICKUP_UNAVAILABLE/)
  } finally {
    await db.close()
  }
})

test("slot capacity: full slots are refused, other slots work, cancelled and expired orders free the place", async () => {
  const db = await setup({ capacity: 1 })
  try {
    const first = await create(db, "a", { slotMins: 120 })
    await assert.rejects(create(db, "b", { slotMins: 120 }), /SLOT_FULL/)
    await create(db, "c", { slotMins: 180 })
    // The unpaid order frees the place once its payment time has passed.
    await db.query("update marketplace_orders set payment_deadline=now()-interval '1 minute' where id=$1", [first])
    const again = await create(db, "d", { slotMins: 120 })
    assert.ok(again)
    // A cancelled order frees it too.
    await assert.rejects(create(db, "e", { slotMins: 120 }), /SLOT_FULL/)
    await act(db, again, "cancel")
    await create(db, "f", { slotMins: 120 })
  } finally {
    await db.close()
  }
})

test("two buyers racing for the last place: exactly one wins", async () => {
  const db = await setup({ capacity: 1 })
  try {
    const results = await Promise.allSettled([create(db, "r1", { slotMins: 120 }), create(db, "r2", { slotMins: 120 })])
    // Both quotes are built before either order, so the second must be refused inside the function.
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
    assert.match(String(results.find((r) => r.status === "rejected").reason), /SLOT_FULL/)
  } finally {
    await db.close()
  }
})

test("ready for pickup and handover with the buyer's code", async () => {
  const db = await setup()
  try {
    const id = await create(db, "h1", { slotMins: 120 })
    await assert.rejects(db.query("select marketplace_pickup_ready($1,$2)", [id, uid]), /INVALID_TRANSITION/)
    await paidAndAccepted(db, id)
    await db.query("select marketplace_pickup_ready($1,$2)", [id, uid])
    await db.query("select marketplace_pickup_ready($1,$2)", [id, uid])
    assert.equal((await db.query("select count(*)::int as n from marketplace_events where order_id=$1 and kind='ready'", [id])).rows[0].n, 1)
    const code = (await order(db, id)).pickup_code
    const wrong = code === "0000" ? "1111" : "0000"
    await assert.rejects(db.query("select marketplace_handover($1,$2,$3,null)", [id, uid, wrong]), /PICKUP_CODE_INVALID/)
    await assert.rejects(db.query("select marketplace_handover($1,$2,null,null)", [id, uid]), /REASON_REQUIRED/)
    await db.query("select marketplace_handover($1,$2,$3,null)", [id, uid, code])
    assert.equal((await order(db, id)).fulfillment_state, "fulfilled")
    const handed = (await db.query("select customer_visible, details from marketplace_events where order_id=$1 and kind='handed_over'", [id])).rows[0]
    assert.equal(handed.customer_visible, false)
    assert.equal(handed.details.withCode, true)
    assert.equal(JSON.stringify(handed.details).includes(code), false, "the code is never stored in an event")
  } finally {
    await db.close()
  }
})

test("handover without a code needs a reason and says so in the event", async () => {
  const db = await setup()
  try {
    const id = await create(db, "h2", { slotMins: 120 })
    await paidAndAccepted(db, id)
    await db.query("select marketplace_handover($1,$2,null,$3)", [id, uid, "Buyer lost the code"])
    const handed = (await db.query("select details from marketplace_events where order_id=$1 and kind='handed_over'", [id])).rows[0]
    assert.equal(handed.details.withCode, false)
    assert.equal(handed.details.reason, "Buyer lost the code")
  } finally {
    await db.close()
  }
})

test("delivery request: needs the store switch, then the seller arranges, updates and completes it", async () => {
  const db = await setup()
  try {
    await assert.rejects(create(db, "d0", { mode: "delivery_request" }), /DELIVERY_UNAVAILABLE/)
    const id = await create(db, "d1", { mode: "delivery_request", flag: true })
    const o = await order(db, id)
    assert.equal(o.fulfillment_mode, "delivery_request")
    assert.equal(o.pickup_code, null)
    await assert.rejects(db.query("select marketplace_arrange_delivery($1,$2,$3)", [id, uid, { carrier: "Yandex Go" }]), /INVALID_TRANSITION/)
    await paidAndAccepted(db, id)
    await assert.rejects(db.query("select marketplace_arrange_delivery($1,$2,$3)", [id, uid, { carrier: " " }]), /CARRIER_REQUIRED/)
    await db.query("select marketplace_arrange_delivery($1,$2,$3)", [id, uid, { carrier: "Yandex Go", feeAmount: "300", feeCurrency: "rub", etaText: "2:10 to 2:40 PM", trackingUrl: "https://go.yandex/x" }])
    await db.query("select marketplace_arrange_delivery($1,$2,$3)", [id, uid, { carrier: "Yandex Go", feeAmount: "350", feeCurrency: "RUB" }])
    const d = (await db.query("select * from marketplace_order_delivery where order_id=$1", [id])).rows[0]
    assert.equal(d.carrier, "Yandex Go")
    assert.equal(Number(d.fee_amount), 350)
    assert.equal(d.fee_currency, "RUB")
    const kinds = (await db.query("select kind from marketplace_events where order_id=$1 and kind like 'delivery_%' order by created_at, id", [id])).rows.map((r) => r.kind)
    assert.deepEqual(kinds, ["delivery_arranged", "delivery_updated"])
    await assert.rejects(db.query("select marketplace_arrange_delivery($1,$2,$3)", [id, uid, { carrier: "X", trackingUrl: "javascript:alert(1)" }]), /check|violat/i)
    await act(db, id, "fulfill", { note: "Delivered" })
    assert.equal((await order(db, id)).fulfillment_state, "fulfilled")
  } finally {
    await db.close()
  }
})

const merchant = "77777777-7777-4777-8777-777777777777"
const reminders = async (db) => (await db.query("select * from marketplace_claim_pickup_reminders(now(), now()+interval '75 minutes', 100)")).rows

test("pickup reminder: claimed once, only for paid orders whose slot is within the window", async () => {
  const db = await setup({ capacity: 5 })
  try {
    const soon = await create(db, "m1", { slotMins: 30 })
    const far = await create(db, "m2", { slotMins: 200 })
    const unpaid = await create(db, "m3", { slotMins: 65 })
    const cancelled = await create(db, "m4", { slotMins: 70 })
    for (const id of [soon, far, cancelled]) await paidAndAccepted(db, id)
    await act(db, cancelled, "cancel").catch(() => {})
    await db.query("update marketplace_orders set fulfillment_state='cancelled' where id=$1", [cancelled])
    const first = await reminders(db)
    assert.deepEqual(first.map((r) => r.order_id), [soon])
    assert.equal(first[0].public_id, "T-m1")
    assert.equal(first[0].snapshot.pickupPointId, point)
    assert.deepEqual(await reminders(db), [], "a second run claims nothing")
    assert.ok((await order(db, soon)).pickup_reminder_sent_at)
    assert.equal((await order(db, far)).pickup_reminder_sent_at, null)
    assert.equal((await order(db, unpaid)).pickup_reminder_sent_at, null)
  } finally {
    await db.close()
  }
})

test("a handed-over pickup is not reminded", async () => {
  const db = await setup({ capacity: 5 })
  try {
    const id = await create(db, "m5", { slotMins: 30 })
    await paidAndAccepted(db, id)
    await db.query("select marketplace_handover($1,$2,$3,null)", [id, uid, (await order(db, id)).pickup_code])
    assert.deepEqual(await reminders(db), [])
  } finally {
    await db.close()
  }
})

test("delivery nudge: only after the wait, once per order, never for an arranged delivery", async () => {
  const db = await setup()
  try {
    const waiting = await create(db, "n1", { mode: "delivery_request", flag: true })
    const arranged = await create(db, "n2", { mode: "delivery_request" })
    for (const id of [waiting, arranged]) {
      await paidAndAccepted(db, id)
      await db.query("update marketplace_orders set merchant_id=$2 where id=$1", [id, merchant])
    }
    await db.query("select marketplace_arrange_delivery($1,$2,$3)", [arranged, uid, { carrier: "Boxberry" }])
    const nudge = async () => Number((await db.query("select marketplace_claim_delivery_nudges(interval '3 hours', 100) as n")).rows[0].n)
    assert.equal(await nudge(), 0, "accepted just now: too early")
    await db.query("update marketplace_events set created_at=now()-interval '4 hours' where kind='accept'")
    assert.equal(await nudge(), 1)
    assert.equal(await nudge(), 0, "once per order")
    const rows = (await db.query("select * from notified")).rows
    assert.equal(rows.length, 1)
    assert.equal(rows[0].kind, "delivery_unarranged")
    assert.equal(rows[0].payload.orderId, waiting)
    assert.equal(rows[0].dedupe, "delivery-unarranged:" + waiting)
    assert.ok((await order(db, waiting)).delivery_nudge_sent_at)
    assert.equal((await order(db, arranged)).delivery_nudge_sent_at, null)
  } finally {
    await db.close()
  }
})

const exceptions = async (db) => (await db.query("select * from marketplace_logistics_exceptions(3, 120) order by public_id")).rows.map((r) => [r.public_id, r.kind])

test("Office exceptions: delivery not arranged, pickup not collected, and a slot over capacity", async () => {
  const db = await setup({ capacity: 2 })
  try {
    const waiting = await create(db, "x1", { mode: "delivery_request", flag: true })
    const arranged = await create(db, "x2", { mode: "delivery_request" })
    const missed = await create(db, "x3", { slotMins: 120 })
    const a = await create(db, "x4", { slotMins: 180 })
    const b = await create(db, "x5", { slotMins: 180 })
    for (const id of [waiting, arranged, missed, a, b]) await paidAndAccepted(db, id)
    await db.query("select marketplace_arrange_delivery($1,$2,$3)", [arranged, uid, { carrier: "Boxberry" }])
    assert.deepEqual(await exceptions(db), [], "nothing is late yet")

    await db.query("update marketplace_events set created_at=now()-interval '4 hours' where kind='accept'")
    await db.query("update marketplace_orders set pickup_slot_end=now()-interval '3 hours' where id=$1", [missed])
    await db.query("update vendor_pickup_points set capacity=1 where id=$1", [point])
    assert.deepEqual(await exceptions(db), [
      ["T-x1", "delivery_not_arranged"],
      ["T-x3", "not_collected"],
      ["T-x4", "slot_conflict"],
      ["T-x5", "slot_conflict"],
    ])
    await db.query("select marketplace_arrange_delivery($1,$2,$3)", [waiting, uid, { carrier: "Yandex Go" }])
    assert.equal((await exceptions(db)).some(([id]) => id === "T-x1"), false, "arranging clears it")
  } finally {
    await db.close()
  }
})

test("Office stats: orders by way of receiving, collection, and the median wait to a carrier", async () => {
  const db = await setup({ capacity: 5 })
  try {
    const r1 = await create(db, "s1", { mode: "delivery_request", flag: true })
    const r2 = await create(db, "s2", { mode: "delivery_request" })
    const p1 = await create(db, "s3", { slotMins: 120 })
    const p2 = await create(db, "s4", { slotMins: 150 })
    for (const id of [r1, r2, p1, p2]) await paidAndAccepted(db, id)
    await db.query("select marketplace_handover($1,$2,$3,null)", [p1, uid, (await order(db, p1)).pickup_code])
    await db.query("update marketplace_events set created_at=now()-interval '90 minutes' where kind='paid'")
    await db.query("select marketplace_arrange_delivery($1,$2,$3)", [r1, uid, { carrier: "Yandex Go" }])
    const stats = (await db.query("select marketplace_logistics_stats(now()-interval '1 day', now()+interval '1 day') as s")).rows[0].s
    assert.deepEqual(stats.orders, { pickup: 2, deliveryRequest: 2, zoneDelivery: 0 })
    assert.equal(stats.collected, 1)
    assert.equal(stats.deliveryRequestsArranged, 1)
    assert.equal(stats.deliveryRequestsWaiting, 1)
    assert.ok(Math.abs(stats.medianMinutesToArranged - 90) < 1, "about 90 minutes from payment to arranged")
    // Funnel: each order above came from one quote by the same buyer, so started and placed match per way of receiving; the other quotes below add drop.
    assert.deepEqual(stats.checkout.deliveryRequest, { started: 1, placed: 1 })
    assert.deepEqual(stats.checkout.pickup, { started: 1, placed: 1 })
    assert.deepEqual(stats.checkout.zoneDelivery, { started: 0, placed: 0 })
    await assert.rejects(db.query("select marketplace_logistics_stats(now(), now()-interval '1 day')"), /RANGE_INVALID/)
    const empty = (await db.query("select marketplace_logistics_stats(now()+interval '5 days', now()+interval '6 days') as s")).rows[0].s
    assert.equal(empty.medianMinutesToArranged, null)
  } finally {
    await db.close()
  }
})

test("an internal note is stored as a hidden event and needs text", async () => {
  const db = await setup()
  try {
    const id = await create(db, "z1", { slotMins: 120 })
    await db.query("select marketplace_add_note($1,$2,$3)", [id, uid, "  Called the seller, will collect tomorrow  "])
    const ev = (await db.query("select kind, message, customer_visible, actor_id from marketplace_events where order_id=$1 and kind='note'", [id])).rows
    assert.deepEqual(ev.map((e) => [e.message, e.customer_visible, e.actor_id]), [["Called the seller, will collect tomorrow", false, uid]])
    await assert.rejects(db.query("select marketplace_add_note($1,$2,'   ')", [id, uid]), /NOTE_REQUIRED/)
    await assert.rejects(db.query("select marketplace_add_note($1,$2,$3)", [id, uid, "x".repeat(1001)]), /NOTE_TOO_LONG/)
    await assert.rejects(db.query("select marketplace_add_note($1,$2,'hi')", ["66666666-6666-4666-8666-666666666666", uid]), /ORDER_NOT_FOUND/)
  } finally {
    await db.close()
  }
})
