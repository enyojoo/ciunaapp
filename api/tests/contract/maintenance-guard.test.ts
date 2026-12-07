import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { MaintenanceError, assertMoneyMovementsOpen } from "../../lib/maintenance-guard"

const root = join(__dirname, "../..")

test("maintenance mode refuses new money movement", async () => {
  await assert.rejects(
    () => assertMoneyMovementsOpen(async () => ({ maintenanceMode: true })),
    (e: unknown) => e instanceof MaintenanceError && e.status === 503,
  )
})

test("open platform allows money movement", async () => {
  await assert.doesNotReject(() => assertMoneyMovementsOpen(async () => ({ maintenanceMode: false })))
})

test("checkout, send transfers and payout requests call the maintenance guard", () => {
  for (const file of [
    "app/api/hub/checkout/route.ts",
    "app/api/send/transfers/route.ts",
    "app/api/merchant/payouts/route.ts",
  ]) {
    const src = readFileSync(join(root, file), "utf8")
    assert.match(src, /assertMoneyMovementsOpen/, `${file} must block during maintenance`)
  }
})
