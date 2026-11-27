import assert from "node:assert/strict"
import { test } from "node:test"
import { CARRIER_GUIDE_DEFAULTS, GUIDE_KEYS, GUIDE_LANGS, applyGuidePatch, cleanGuideOverrides, guideText } from "../src/marketplace/carrier-guides"

test("every language has every guide text", () => {
  for (const l of GUIDE_LANGS) assert.deepEqual(Object.keys(CARRIER_GUIDE_DEFAULTS[l]), GUIDE_KEYS, l)
})

test("an override wins; clearing it brings the built-in text back; unknown languages fall back to English", () => {
  const key = "guide.yandex.step1"
  assert.equal(guideText("en", key), CARRIER_GUIDE_DEFAULTS.en[key])
  assert.equal(guideText("ru", key, { ru: { [key]: "  Своё  " } }), "Своё")
  assert.equal(guideText("ru", key, { en: { [key]: "x" } }), CARRIER_GUIDE_DEFAULTS.ru[key])
  assert.equal(guideText("xx", key), CARRIER_GUIDE_DEFAULTS.en[key])
  assert.equal(guideText("en", "guide.nope"), "guide.nope")
})

test("overrides are validated: language, key, type and length", () => {
  assert.deepEqual(cleanGuideOverrides({ en: { "guide.own.note": " Hi " } }), { ok: true, value: { en: { "guide.own.note": "Hi" } } })
  assert.deepEqual(cleanGuideOverrides({ en: { "guide.own.note": "  " } }), { ok: true, value: {} })
  assert.deepEqual(cleanGuideOverrides({ xx: {} }), { ok: false, error: "GUIDE_LANG_INVALID" })
  assert.deepEqual(cleanGuideOverrides({ en: { nope: "x" } }), { ok: false, error: "GUIDE_KEY_INVALID" })
  assert.deepEqual(cleanGuideOverrides({ en: { "guide.own.note": 5 } }), { ok: false, error: "GUIDE_TEXT_INVALID" })
  assert.deepEqual(cleanGuideOverrides({ en: { "guide.own.note": "x".repeat(601) } }), { ok: false, error: "GUIDE_TEXT_TOO_LONG" })
})

test("a patch sets, replaces and clears single texts, all or nothing", () => {
  const k1 = "guide.own.note", k2 = "guide.own.lead"
  const first = applyGuidePatch({}, { en: { [k1]: "A" }, ru: { [k2]: "Б" } })
  assert.deepEqual(first, { ok: true, value: { en: { [k1]: "A" }, ru: { [k2]: "Б" } } })
  const second = applyGuidePatch((first as any).value, { en: { [k1]: null }, ru: { [k2]: "В" } })
  assert.deepEqual(second, { ok: true, value: { ru: { [k2]: "В" } } })
  const bad = applyGuidePatch((first as any).value, { en: { [k1]: "ok" }, ru: { nope: "x" } })
  assert.deepEqual(bad, { ok: false, error: "GUIDE_KEY_INVALID" })
  assert.deepEqual(applyGuidePatch({}, null), { ok: false, error: "GUIDE_LANG_INVALID" })
})
