import assert from "node:assert/strict"
import { afterEach, beforeEach, test } from "node:test"
import { maxmindPlace, netOf, placeOfRequest } from "../../lib/ip-place"

const saved = { ...process.env }
beforeEach(() => {
  process.env.MAXMIND_ACCOUNT_ID = "123"
  process.env.MAXMIND_LICENSE_KEY = "test"
  process.env.SUPABASE_SERVICE_ROLE_KEY = "secret"
  delete process.env.MAXMIND_HOST
})
afterEach(() => {
  process.env = { ...saved }
})
const answer = (status: number, body: unknown = {}) => {
  const calls: { url: string; auth: string }[] = []
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, auth: (init.headers as Record<string, string>).Authorization })
    return new Response(JSON.stringify(body), { status })
  }) as unknown as typeof fetch
  return { f, calls }
}
const vilnius = { country: { iso_code: "LT" }, city: { names: { en: "Vilnius", ru: "Вильнюс" } } }
const proxied = (ip: string) => new Request("https://api.ciuna.com/x", { headers: { "x-vercel-forwarded-for": "35.228.130.12", "x-easner-client-ip": ip, "x-vercel-ip-country": "FI" } })
const never = async () => null

test("asks MaxMind with the account and key, and reads country and city", async () => {
  const { f, calls } = answer(200, vilnius)
  assert.deepEqual(await maxmindPlace("81.2.69.142", f), { country: "LT", city: "Vilnius" })
  assert.equal(calls[0]!.url, "https://geolite.info/geoip/v2.1/city/81.2.69.142")
  assert.equal(calls[0]!.auth, `Basic ${Buffer.from("123:test").toString("base64")}`)
  process.env.MAXMIND_HOST = "geoip.maxmind.com"
  await maxmindPlace("81.2.69.142", f)
  assert.match(calls[1]!.url, /^https:\/\/geoip\.maxmind\.com\//)
  process.env.MAXMIND_HOST = "evil.example" // The key only ever goes to MaxMind.
  await maxmindPlace("81.2.69.142", f)
  assert.match(calls[2]!.url, /^https:\/\/geolite\.info\//)
})

test("no keys, an error or no answer means no place, never a failure", async () => {
  for (const status of [400, 401, 402, 404, 429, 500]) assert.deepEqual(await maxmindPlace("81.2.69.142", answer(status).f), { country: null, city: null })
  const broken = (async () => { throw new Error("timeout") }) as unknown as typeof fetch
  assert.deepEqual(await maxmindPlace("81.2.69.142", broken), { country: null, city: null })
  delete process.env.MAXMIND_LICENSE_KEY
  const { f, calls } = answer(200, vilnius)
  assert.deepEqual(await maxmindPlace("81.2.69.142", f), { country: null, city: null })
  assert.equal(calls.length, 0)
})

test("a proxied visitor is looked up once per connection; a direct one never", async () => {
  const { f, calls } = answer(200, vilnius)
  const first = await placeOfRequest(proxied("81.2.69.142"), never, f)
  assert.deepEqual([first.country, first.city, calls.length], ["LT", "Vilnius", 1])
  assert.ok(calls[0]!.url.endsWith("/81.2.69.142"), "the visitor is looked up, not the proxy")
  assert.ok(!String(first.net).includes("81.2"), "the address itself is not stored")
  const again = await placeOfRequest(proxied("81.2.69.142"), async () => first, f)
  assert.deepEqual([again.city, calls.length], ["Vilnius", 1])
  await placeOfRequest(proxied("81.2.69.143"), async () => first, f)
  assert.equal(calls.length, 2, "a new connection is looked up")
  const direct = new Request("https://api.ciuna.com/x", { headers: { "x-vercel-forwarded-for": "203.0.113.10", "x-vercel-ip-country": "RU", "x-vercel-ip-city": "Moscow" } })
  assert.equal((await placeOfRequest(direct, never, f)).city, "Moscow")
  assert.equal(calls.length, 2)
  assert.equal(netOf("unknown"), null)
})
