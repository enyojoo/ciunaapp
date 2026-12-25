import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { serviceLineArt } from "../src/design/service-line-art"

const SLUGS = ["food", "mart", "send", "assistant", "experts", "insurance", "experiences", "gift-packs", "move", "home"]

test("every service line has its own icon and tint, the same drawing as the design system", () => {
  const bundle = readFileSync(new URL("../../../design-system/components/bundle.js", import.meta.url), "utf8")
  const seen = new Set<string>()
  for (const slug of SLUGS) {
    const art = serviceLineArt(slug)
    assert.ok(art, slug)
    assert.ok(bundle.includes(`${art.icon}: '${art.path}'`), `${slug} differs from the design system`)
    seen.add(art.path).add(art.bg)
  }
  assert.equal(seen.size, SLUGS.length * 2)
})

test("older slug spellings find the same icon; unknown ones have none", () => {
  assert.equal(serviceLineArt("gift_packs"), serviceLineArt("gift-packs"))
  assert.equal(serviceLineArt("send-money"), serviceLineArt("send"))
  assert.equal(serviceLineArt("constructor"), null)
})
