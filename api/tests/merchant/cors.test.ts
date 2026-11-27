import assert from "node:assert/strict"
import { test } from "node:test"
import { getCorsHeaders } from "../../lib/cors"

const req = (origin: string) => new Request("https://api.ciuna.com/api/merchant/me", { headers: { origin } }) as any

test("seller portal may call the API and send the acting-merchant header", () => {
  const h = getCorsHeaders(req("https://seller.ciuna.com"))
  assert.equal(h["Access-Control-Allow-Origin"], "https://seller.ciuna.com")
  assert.match(h["Access-Control-Allow-Headers"], /X-Merchant-Id/i)
  assert.match(h["Access-Control-Allow-Headers"], /Authorization/)
})

test("local seller and unknown origins", () => {
  assert.equal(getCorsHeaders(req("http://localhost:3003"))["Access-Control-Allow-Origin"], "http://localhost:3003")
  assert.equal(getCorsHeaders(req("https://evil.example"))["Access-Control-Allow-Origin"], undefined)
})

const get = (origin: string, path: string, method = "GET") => new Request(`https://api.ciuna.com${path}`, { method, headers: { origin } }) as any

test("public cached catalogue reads answer every origin with * (a CDN caches one response for all sites)", () => {
  for (const o of ["https://app.ciuna.com", "https://ciunaapp.vercel.app", "https://evil.example"]) {
    const h = getCorsHeaders(get(o, "/api/hub/service-lines"))
    assert.equal(h["Access-Control-Allow-Origin"], "*")
    assert.equal(h.Vary, undefined)
  }
  assert.equal(getCorsHeaders(get("https://app.ciuna.com", "/api/expert/profiles"))["Access-Control-Allow-Origin"], "*")
  assert.equal(getCorsHeaders(get("https://app.ciuna.com", "/api/expert/profiles/ada-obi"))["Access-Control-Allow-Origin"], "*")
  assert.equal(getCorsHeaders(get("https://app.ciuna.com", "/api/expert/catalog-services"))["Access-Control-Allow-Origin"], "*")
  assert.equal(getCorsHeaders(get("https://app.ciuna.com", "/api/hub/service-lines", "OPTIONS"))["Access-Control-Allow-Origin"], "*")
})

test("everything else keeps the exact origin and Vary: Origin", () => {
  const h = getCorsHeaders(get("https://app.ciuna.com", "/api/hub/cart"))
  assert.equal(h["Access-Control-Allow-Origin"], "https://app.ciuna.com")
  assert.equal(h.Vary, "Origin")
  assert.equal(getCorsHeaders(get("https://app.ciuna.com", "/api/hub/service-lines", "POST"))["Access-Control-Allow-Origin"], "https://app.ciuna.com")
  assert.equal(getCorsHeaders(get("https://evil.example", "/api/hub/cart"))["Access-Control-Allow-Origin"], undefined)
})
