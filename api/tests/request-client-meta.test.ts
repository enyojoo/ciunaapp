import assert from "node:assert/strict"
import { test } from "node:test"
import { getClientIp, getClientPlace } from "../lib/request-client-meta"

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

test("the place comes from a direct request and is never the proxy's", () => {
  const vilnius = { "x-vercel-ip-country": "LT", "x-vercel-ip-city": "Vilnius" }
  assert.deepEqual(getClientPlace(req({ "x-vercel-forwarded-for": "203.0.113.10", ...vilnius })), { country: "LT", city: "Vilnius" })
  assert.deepEqual(getClientPlace(req({ "x-vercel-forwarded-for": "203.0.113.10", "x-vercel-ip-country": "BR", "x-vercel-ip-city": "S%C3%A3o%20Paulo" })), { country: "BR", city: "São Paulo" })
  assert.deepEqual(getClientPlace(req({ "x-vercel-forwarded-for": "35.228.130.12", "x-vercel-ip-country": "FI", "x-vercel-ip-city": "Hamina" })), { country: null, city: null })
  assert.deepEqual(getClientPlace(req({ "x-vercel-forwarded-for": "35.200.1.1", "x-easner-client-ip": "203.0.113.10", ...vilnius })), { country: null, city: null })
  assert.deepEqual(getClientPlace(req({})), { country: null, city: null })
  // Adding the proxy's header to a direct request does not hide the place.
  assert.deepEqual(getClientPlace(req({ "x-vercel-forwarded-for": "203.0.113.10", "x-easner-client-ip": "198.51.100.7", ...vilnius })), { country: "LT", city: "Vilnius" })
})
