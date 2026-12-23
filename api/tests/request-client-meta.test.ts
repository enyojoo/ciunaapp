import assert from "node:assert/strict"
import { test } from "node:test"
import { getClientIp } from "../lib/request-client-meta"

const req = (headers: Record<string, string>) => new Request("https://api.ciuna.com/api/auth/login", { headers })

test("direct Vercel keeps the visitor IP (USA, UK, …)", () => {
  assert.equal(getClientIp(req({ "x-vercel-forwarded-for": "203.0.113.10" })), "203.0.113.10")
  assert.equal(getClientIp(req({ "x-vercel-forwarded-for": "81.2.69.142" })), "81.2.69.142")
})

test("Finland Caddy does not record the VM as the login location", () => {
  assert.equal(
    getClientIp(
      req({
        "x-vercel-forwarded-for": "35.228.130.12",
        "x-easner-client-ip": "203.0.113.10",
      }),
    ),
    "203.0.113.10",
  )
  assert.equal(
    getClientIp(
      req({
        "x-vercel-forwarded-for": "35.228.130.12",
        "x-forwarded-for": "81.2.69.142, 35.228.130.12",
      }),
    ),
    "81.2.69.142",
  )
  assert.equal(getClientIp(req({ "x-vercel-forwarded-for": "35.228.130.12" })), "unknown")
})
