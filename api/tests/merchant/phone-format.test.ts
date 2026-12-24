import assert from "node:assert/strict"
import { test } from "node:test"
import { formatPhone } from "../../../packages/shared/src/region/region-pack"

test("Russian numbers are grouped as they are typed; others are left alone", () => {
  assert.equal(formatPhone("+79123456789"), "+7 912 345-67-89")
  assert.equal(formatPhone("89123456789"), "+7 912 345-67-89")
  assert.equal(formatPhone("+7912"), "+7 912")
  assert.equal(formatPhone("+7"), "+7")
  assert.equal(formatPhone("8"), "8")
  assert.equal(formatPhone("+234 803 000 0000"), "+234 803 000 0000")
  assert.equal(formatPhone("+791234567890123"), "+791234567890123")
  assert.equal(formatPhone("call me"), "call me")
})
