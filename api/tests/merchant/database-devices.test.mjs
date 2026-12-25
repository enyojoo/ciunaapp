import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../../../", import.meta.url))
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite")

const ada = "11111111-1111-4111-8111-111111111111"
const bo = "22222222-2222-4222-8222-222222222222"
const phone = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const laptop = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const bos = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

test("devices: recorded for a live session of that person only, listed with place, cleared when signed out", async () => {
  const db = new PGlite()
  await db.exec(`create role service_role; create role anon; create role authenticated;
    create table users(id uuid primary key);
    create schema if not exists auth;
    create table auth.sessions(id uuid primary key, user_id uuid, user_agent text, created_at timestamptz default now(), updated_at timestamptz default now(), refreshed_at timestamp, not_after timestamptz);`)
  const file = fs.readFileSync(root + "supabase/deploy/signed-in-devices.sql", "utf8")
  await db.exec(file)
  await db.exec(file) // safe to re-run
  assert.equal(file, fs.readFileSync(root + "supabase/migrations/20261225180000_signed_in_devices.sql", "utf8"))
  await db.query("insert into users values($1),($2)", [ada, bo])
  await db.query("insert into auth.sessions(id,user_id,user_agent) values($1,$2,'okhttp'),($3,$2,'Chrome'),($4,$5,'Safari')", [phone, ada, laptop, bos, bo])
  const seen = async (user, session, device, country, city) =>
    (await db.query("select user_device_seen($1,$2,$3,'ios',$4,$5) as ok", [user, session, device, country, city])).rows[0].ok
  const list = async (user) => (await db.query("select * from user_devices_list($1)", [user])).rows

  assert.equal(await seen(ada, phone, "iPhone 17", "RU", "Moscow"), true)
  assert.equal(await seen(ada, laptop, "Mac", "LT", "Vilnius"), true)
  assert.equal(await seen(ada, bos, "Stolen", "US", null), false, "someone else's session is refused")
  let rows = await list(ada)
  assert.deepEqual(rows.map((r) => [r.id, r.device, r.country, r.city]).sort(), [[phone, "iPhone 17", "RU", "Moscow"], [laptop, "Mac", "LT", "Vilnius"]])
  assert.deepEqual((await list(bo)).map((r) => [r.id, r.device]), [[bos, null]], "a device not recorded yet is still listed")

  // The place follows the last use, and an unknown place replaces an old one.
  await seen(ada, phone, null, null, null)
  rows = await list(ada)
  assert.deepEqual(rows.filter((r) => r.id === phone).map((r) => [r.device, r.country, r.city]), [["iPhone 17", null, null]])

  await db.query("delete from auth.sessions where id = $1", [laptop])
  assert.equal((await list(ada)).length, 1)
  await seen(ada, phone, "iPhone 17", "RU", null)
  assert.equal((await db.query("select count(*)::int as n from user_session_devices")).rows[0].n, 1, "the signed-out device's place is not kept")
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`)
    await assert.rejects(db.query("select * from user_session_devices"))
    await assert.rejects(db.query("select * from user_devices_list($1)", [ada]))
    await db.exec("reset role")
  }
})
