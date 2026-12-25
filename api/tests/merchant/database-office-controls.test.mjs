import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../../../", import.meta.url))
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite")
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`

async function setup() {
  const db = new PGlite()
  await db.exec(`create role service_role; create role anon; create role authenticated; create schema auth;
    create table auth.mfa_factors (id uuid default gen_random_uuid(), user_id uuid, status text);
    create table admin_users (id uuid primary key, role text);
    create type tx_status as enum ('pending','processing','completed','failed','cancelled');
    create table users (id uuid primary key, created_at timestamptz not null default now() - interval '100 days');
    create table recipients (id uuid primary key, account_number text);
    create table transactions (transaction_id text primary key, user_id uuid, recipient_id uuid, transaction_source text default 'send',
      status tx_status not null default 'pending', send_amount numeric, send_currency text default 'RUB', created_at timestamptz not null default now());
    alter table transactions enable row level security;
    create policy own on transactions for select to authenticated using (true);
    grant usage on schema public to authenticated; grant select on transactions to authenticated;`)
  const sql = fs.readFileSync(root + "supabase/deploy/office-controls.sql", "utf8")
  await db.exec(sql)
  await db.exec(sql) // safe to re-run
  for (const n of [1, 2, 3, 4]) await db.query("insert into users(id) values($1)", [id(n)])
  return db
}
const send = (db, ref, user, amount, extra = {}) =>
  db.query("insert into transactions(transaction_id,user_id,send_amount,recipient_id,status,created_at,transaction_source) values($1,$2,$3,$4,$5,now() - ($6||' minutes')::interval,$7)",
    [ref, id(user), amount, extra.recipient ?? null, extra.status ?? "pending", String(extra.ago ?? 0), extra.source ?? "send"])
const scan = async (db) => (await db.query("select compliance_scan() n")).rows[0].n
const alerts = async (db, rule) => (await db.query("select transaction_id, status, details from compliance_alerts where rule_key=$1 order by transaction_id", [rule])).rows

test("large and new-account rules raise one alert per transfer, once", async () => {
  const db = await setup()
  await send(db, "SMALL", 1, 14999)
  await send(db, "BIG", 1, 15000)
  await send(db, "DEAD", 1, 90000, { status: "cancelled" })
  await send(db, "ORDER", 1, 90000, { source: "marketplace" })
  await db.query("update users set created_at = now() - interval '2 days' where id=$1", [id(2)])
  await send(db, "NEW", 2, 10000)
  assert.equal(await scan(db), 2)
  assert.equal(await scan(db), 0)
  assert.deepEqual((await alerts(db, "large_transfer")).map((a) => a.transaction_id), ["BIG"])
  assert.equal((await alerts(db, "new_account"))[0].transaction_id, "NEW")
})

test("velocity raises one alert per customer while it is open", async () => {
  const db = await setup()
  for (let i = 0; i < 4; i++) await send(db, `A${i}`, 1, 100, { ago: 50 - i })
  assert.equal(await scan(db), 0)
  await send(db, "A5", 1, 100, { ago: 10 })
  assert.equal(await scan(db), 1)
  await send(db, "A6", 1, 100)
  assert.equal(await scan(db), 0)
})

test("several customers paying one account is flagged; a switched-off rule is not", async () => {
  const db = await setup()
  for (const n of [1, 2, 3]) {
    await db.query("insert into recipients values($1,$2)", [id(10 + n), n === 2 ? "1234 5678" : "12345678"])
    await send(db, `R${n}`, n, 100, { recipient: id(10 + n) })
  }
  await db.query("update compliance_rules set enabled=false where key='shared_recipient'")
  assert.equal(await scan(db), 0)
  await db.query("update compliance_rules set enabled=true where key='shared_recipient'")
  assert.equal(await scan(db), 3)
})

test("staff with an authenticator read nothing before the code; everyone else is unchanged", async () => {
  const db = await setup()
  await send(db, "T", 1, 100)
  await db.query("insert into admin_users values($1,'ops'),($2,'ops')", [id(3), id(4)])
  await db.query("insert into auth.mfa_factors(user_id,status) values($1,'verified'),($2,'verified')", [id(3), id(1)])
  const seen = async (sub, aal) => {
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: id(sub), aal })])
    await db.exec("set role authenticated")
    const n = (await db.query("select count(*)::int n from transactions")).rows[0].n
    await db.exec("reset role")
    return n
  }
  assert.equal(await seen(3, "aal1"), 0)
  assert.equal(await seen(3, "aal2"), 1)
  assert.equal(await seen(4, "aal1"), 1)
  assert.equal(await seen(1, "aal1"), 1)
})
