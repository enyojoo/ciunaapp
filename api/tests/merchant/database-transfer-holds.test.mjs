import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../../../", import.meta.url))
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite")
const admin = "55555555-5555-4555-8555-555555555555"

async function setup() {
  const db = new PGlite()
  await db.exec(`create role service_role; create role anon; create role authenticated;
    create type tx_status as enum ('pending','processing','completed','failed','cancelled');
    create table transactions (transaction_id text primary key, status tx_status not null, gateway_status text, completed_at timestamptz);`)
  const sql = fs.readFileSync(root + "supabase/deploy/office-screens.sql", "utf8")
  await db.exec(sql)
  await db.exec(sql) // safe to re-run
  return db
}
const hold = (db, id, note, release = false) => db.query("select office_transfer_hold($1,$2,$3,$4)", [id, admin, note, release])
const complete = async (db, id) =>
  (await db.query("update transactions set status='completed', completed_at=now(), gateway_status='succeeded' where transaction_id=$1 returning status::text, gateway_status, completed_at", [id])).rows[0]

test("a held transfer keeps the payment but does not complete until released", async () => {
  const db = await setup()
  await db.query("insert into transactions(transaction_id,status) values('A','pending'),('B','processing'),('C','processing'),('D','completed')")
  for (const id of ["A", "B"]) await hold(db, id, "Checking the sender")
  assert.deepEqual(await complete(db, "A"), { status: "processing", gateway_status: "succeeded", completed_at: null })
  assert.deepEqual(await complete(db, "B"), { status: "processing", gateway_status: "succeeded", completed_at: null })
  assert.equal((await complete(db, "C")).status, "completed")
  // other moves are not blocked
  await db.query("update transactions set status='failed' where transaction_id='A'")
  await hold(db, "B", "Sender confirmed", true)
  assert.equal((await complete(db, "B")).status, "completed")
})

test("hold rules", async () => {
  const db = await setup()
  await db.query("insert into transactions(transaction_id,status) values('A','processing'),('D','completed')")
  await assert.rejects(hold(db, "A", "  x "), /REASON_REQUIRED/)
  await assert.rejects(hold(db, "nope", "reason"), /TRANSFER_NOT_FOUND/)
  await assert.rejects(hold(db, "D", "reason"), /INVALID_TRANSITION/)
  await assert.rejects(hold(db, "A", "reason", true), /INVALID_TRANSITION/)
  await hold(db, "A", "reason")
  await assert.rejects(hold(db, "A", "again"), /INVALID_TRANSITION/)
})
