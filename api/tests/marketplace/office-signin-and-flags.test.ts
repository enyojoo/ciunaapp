import test from "node:test"
import assert from "node:assert/strict"
import { needsSecondStep } from "../../lib/office/two-step"
import { referralFlags, BURST_COUNT } from "../../lib/office/referral-flags"

const token = (aal?: string) => `x.${Buffer.from(JSON.stringify(aal ? { aal } : {})).toString("base64url")}.y`

test("only someone with a verified authenticator is asked for its code", () => {
  for (const factors of [undefined, null, [], [{ status: "unverified" }]]) assert.equal(needsSecondStep({ factors }, token("aal1")), false)
  const factors = [{ status: "verified" }]
  assert.equal(needsSecondStep({ factors }, token("aal1")), true)
  assert.equal(needsSecondStep({ factors }, token()), true)
  assert.equal(needsSecondStep({ factors }, "broken"), true)
  assert.equal(needsSecondStep({ factors }, token("aal2")), false)
})

test("referral hints: shared phone, shared recipient account, a burst of sign-ups", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 0, 1, h)).toISOString()
  const friend = (id: string, inviter: string, phone: string | null, h: number) => ({ id, referred_by_user_id: inviter, phone, created_at: at(h) })
  const burst = Array.from({ length: BURST_COUNT }, (_, i) => friend(`b${i}`, "busy", null, i))
  const slow = Array.from({ length: BURST_COUNT }, (_, i) => friend(`s${i}`, "slow", null, i * 30))
  const flags = referralFlags(
    [friend("f1", "a", "8 900 123-45-67", 0), friend("f2", "a", "", 100), ...burst, ...slow],
    new Map([["a", "+7 (900) 123 45 67"]]),
    new Map([["a", new Set(["40817810000000000001"])], ["f2", new Set(["40817810000000000001"])]]),
  )
  assert.deepEqual(flags.f1, ["same_phone"])
  assert.deepEqual(flags.f2, ["same_recipient_account"])
  for (const f of burst) assert.deepEqual(flags[f.id], ["many_signups"])
  for (const f of slow) assert.equal(flags[f.id], undefined)
})
