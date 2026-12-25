import test from "node:test"
import assert from "node:assert/strict"
import { fairRating, rankStores, splitForDiscovery } from "../src/hub/recommend"

const s = (id: string, communities: string[], extra = {}) => ({ id, name: id, communities, ...extra })
const ids = (l: { id: string }[]) => l.map((v) => v.id).join(",")

test("my communities change the order and hide nothing", () => {
  const all = [s("a", ["chinese"], { rating_avg: 5, rating_count: 200 }), s("b", ["nigerian"]), s("c", [])]
  const ranked = rankStores(all, ["nigerian"])
  assert.equal(ranked[0]!.id, "b")
  assert.equal(ranked.length, 3)
  assert.equal(ids(all), "a,b,c", "the list passed in is not changed")
})

test("then open now, rating, known stores and name", () => {
  const shut = { hours_configured: true, is_open: false, rating_avg: 5, rating_count: 99 }
  assert.equal(ids(rankStores([s("shut", [], shut), s("open", [])], [])), "open,shut")
  assert.equal(ids(rankStores([s("a", []), s("b", [])], [], new Set(["b"]))), "b,a")
  assert.equal(ids(rankStores([s("low", [], { rating_avg: 4.1, rating_count: 50 }), s("high", [], { rating_avg: 4.8, rating_count: 50 })], [])), "high,low")
  assert.equal(ids(rankStores([s("known", [], { rating_avg: 4.1, rating_count: 50 }), s("better", [], { rating_avg: 4.8, rating_count: 50 })], [], new Set(["known"]))), "better,known")
  assert.equal(ids(rankStores([s("b", []), s("a", [])], [])), "a,b")
})

test("one perfect review does not beat many very good ones", () => {
  assert.ok(fairRating(s("one", [], { rating_avg: 5, rating_count: 1 })) < fairRating(s("many", [], { rating_avg: 4.8, rating_count: 100 })))
})

test("discovery: only other communities, no store in both rows, none lost", () => {
  const all = rankStores([s("mine", ["nigerian"]), s("both", ["nigerian", "chinese"]), s("any", []), s("x", ["chinese"]), s("y", ["korean"])], ["nigerian"])
  const { main, discover } = splitForDiscovery(all, ["nigerian"], "2026-12-25")
  assert.deepEqual(main.map((v) => v.id).sort(), ["any", "both", "mine"])
  assert.deepEqual(discover.map((v) => v.id).sort(), ["x", "y"])
})

test("discovery: steady within a day, changes across days, closed stores last", () => {
  const others = Array.from({ length: 12 }, (_, i) => s(`s${i}`, ["chinese"]))
  const list = [s("mine", ["nigerian"]), ...others]
  const on = (d: string) => ids(splitForDiscovery(list, ["nigerian"], d).discover)
  assert.equal(on("2026-12-25"), on("2026-12-25"))
  assert.ok(new Set(["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"].map(on)).size >= 3)
  assert.equal(splitForDiscovery(list, ["nigerian"], "d").discover.length, 8)
  const withShut = [s("mine", ["nigerian"]), s("shut", ["chinese"], { hours_configured: true, is_open: false }), s("open", ["korean"])]
  assert.equal(ids(splitForDiscovery(withShut, ["nigerian"], "d").discover), "open,shut")
})

test("no split without a choice, or when no store here serves it", () => {
  const list = [s("a", ["chinese"]), s("b", [])]
  assert.equal(splitForDiscovery(list, [], "d").main.length, 2)
  assert.equal(splitForDiscovery(list, ["korean"], "d").main.length, 2)
  assert.equal(splitForDiscovery(list, ["korean"], "d").discover.length, 0)
})
