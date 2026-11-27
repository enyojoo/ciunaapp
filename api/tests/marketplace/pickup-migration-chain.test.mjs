import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"
const root = fileURLToPath(new URL("../../../", import.meta.url))
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite")
const MINE = "20261117100000_pickup_and_delivery_requests.sql"

/** The tests in pickup-database.test.mjs use a trimmed schema. This one applies every migration from the marketplace lifecycle on, in order, then ours. */
test("the pickup migration applies on top of every earlier migration, and can be run twice", async () => {
  const db = new PGlite()
  try {
    await db.exec(fs.readFileSync(root + "supabase/tests/marketplace-baseline.sql", "utf8"))
    const files = fs.readdirSync(root + "supabase/migrations").filter((f) => f.endsWith(".sql")).sort()
    for (const f of files) {
      if (f < "20260925090000_marketplace_lifecycle.sql" || f >= MINE) continue
      await db.exec(fs.readFileSync(root + "supabase/migrations/" + f, "utf8"))
    }
    const mine = fs.readFileSync(root + "supabase/migrations/" + MINE, "utf8")
    await db.exec(mine)
    await db.exec(mine)
    const fns = (await db.query("select proname from pg_proc where proname = any($1)", [[
      "marketplace_pickup_ready", "marketplace_handover", "marketplace_arrange_delivery", "marketplace_claim_pickup_reminders",
      "marketplace_claim_delivery_nudges", "marketplace_logistics_exceptions", "marketplace_logistics_stats", "marketplace_add_note",
    ]])).rows.map((r) => r.proname)
    assert.equal(new Set(fns).size, 8)
    // It extends the seller alert roles without dropping the earlier kinds.
    const roles = async (k) => (await db.query("select seller_roles_for($1) as r", [k])).rows[0].r
    assert.deepEqual(await roles("delivery_unarranged"), ["owner", "manager", "staff"])
    assert.deepEqual(await roles("message_new"), ["owner", "manager", "staff"])
    assert.deepEqual(await roles("payout_update"), ["owner", "finance"])
    // The deploy copy is the migration with a two-line header.
    const deploy = fs.readFileSync(root + "supabase/deploy/pickup-and-delivery-requests.sql", "utf8").split("\n").slice(2).join("\n")
    assert.equal(deploy, mine)
  } finally {
    await db.close()
  }
})
