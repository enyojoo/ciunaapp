import test from "node:test"
import assert from "node:assert/strict"
import { loadStoreLanguages } from "../../lib/merchant/storefront"

const db = (result: unknown) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => result }) }) }) }) as never

test("store languages come from the seller account and never break the page", async () => {
  assert.deepEqual(await loadStoreLanguages(db({ data: { languages: ["en", "ru"] }, error: null }), "m1"), ["en", "ru"])
  assert.deepEqual(await loadStoreLanguages(db({ data: null, error: { message: "down" } }), "m1"), [])
  assert.deepEqual(await loadStoreLanguages(db({ data: { languages: ["en"] }, error: null }), null), [])
})
