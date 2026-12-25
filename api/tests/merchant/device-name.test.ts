import assert from "node:assert/strict"
import { test } from "node:test"
import { deviceName, placeName, sessionIdOf, toDeviceSession } from "../../lib/account/sessions"

test("devices are named from how they signed in", () => {
  assert.equal(deviceName("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"), "Chrome · macOS")
  assert.equal(deviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile Safari/604.1"), "Safari · iPhone")
  assert.equal(deviceName("okhttp/4.12.0"), "Ciuna · Android")
  assert.equal(deviceName("Ciuna/1 CFNetwork/1568 Darwin/24.0.0"), "Ciuna · iPhone")
  assert.equal(deviceName(null), null)
})

test("the session id is read from the access token, and a bad token gives none", () => {
  const token = `x.${Buffer.from(JSON.stringify({ session_id: "abc" })).toString("base64url")}.y`
  assert.equal(sessionIdOf(token), "abc")
  assert.equal(sessionIdOf("nonsense"), null)
  assert.equal(sessionIdOf(null), null)
})

test("a device shows its model, its place in the viewer's language and the right picture", () => {
  assert.equal(placeName("LT", "Vilnius", "en"), "Vilnius, Lithuania")
  assert.equal(placeName("RU", "Moscow", "ru"), "Москва, Россия")
  assert.equal(placeName("NG", null, "en"), "Nigeria")
  assert.equal(placeName(null, "Moscow", "en"), null)
  const row = { id: "a", user_agent: "Ciuna/1 CFNetwork/1568 Darwin/24.0.0", last_seen_at: "2026-12-25T00:00:00Z" }
  assert.deepEqual(toDeviceSession({ ...row, device: "iPhone 17", platform: "ios", country: "RU", city: null }, "a", "en"), {
    id: "a", device: "iPhone 17", kind: "phone", country: "RU", place: "Russia", current: true, lastSeenAt: row.last_seen_at,
  })
  // A device recorded before this existed still has a name, just no place.
  const old = toDeviceSession({ ...row, user_agent: "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36" }, "b", "en")
  assert.deepEqual([old.device, old.kind, old.place, old.current], ["Chrome · Windows", "computer", null, false])
})
