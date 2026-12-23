import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../../../", import.meta.url))
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite")
const sql = fs.readFileSync(root + "supabase/deploy/office-roles.sql", "utf8")
const ROLES = ["support", "ops", "finance", "compliance", "admin", "super_admin"]

async function run(ddl, seed = "") {
  const db = new PGlite()
  await db.exec(ddl + seed)
  await db.exec(sql)
  await db.exec(sql) // safe to re-run
  return db
}
const insert = (db, role) => db.query("insert into admin_users(role) values($1)", [role])
async function checkRoles(db) {
  for (const r of ROLES) await insert(db, r)
  await assert.rejects(insert(db, "owner"))
}

test("office roles: works with no prior constraint and no table", async () => {
  await checkRoles(await run("create table admin_users(id serial primary key, role text not null default 'admin');"))
  await run("select 1;")
})

test("office roles: replaces an older constraint of any name, leaving existing rows alone", async () => {
  const db = await run(
    "create table admin_users(id serial primary key, status text check (status in ('active')), role text not null constraint legacy_rule check (role in ('admin','super_admin','moderator')));",
    "insert into admin_users(role) values('moderator'),('admin');",
  )
  await checkRoles(db)
  const rows = (await db.query("select role from admin_users where id <= 2 order by id")).rows
  assert.deepEqual(rows.map((r) => r.role), ["moderator", "admin"])
  // constraints on other columns stay
  await assert.rejects(db.query("insert into admin_users(role,status) values('ops','gone')"))
})

test("office roles: an enum column gets the missing values", async () => {
  const db = await run("create type admin_role as enum ('admin','super_admin'); create table admin_users(id serial primary key, role admin_role not null);")
  for (const r of ROLES) await insert(db, r)
})
