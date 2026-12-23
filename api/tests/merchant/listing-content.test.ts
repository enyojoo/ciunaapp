import test from "node:test"
import assert from "node:assert/strict"
import { productContentChanged, serviceContentChanged } from "../../lib/merchant/listing-content"

const product = {
  title: "Soup", short_description: "", long_description: null, image_url: "a.jpg", gallery: [], category: "Meals", main_category: null,
  translations: { ru: { title: "Суп", short_description: "Горячий" } }, pricing_type: "fixed", fulfillment_mode: "delivery",
  price: 100, stock: 5, available: true, sla: "30 min", sold_out: false,
  options: [{ id: "size", name: "Size", required: true, max: 1, choices: [{ id: "l", name: "Large", priceDelta: 50, available: true }] }],
}

test("content changes send an approved product back to review", () => {
  for (const patch of [
    { title: "Stew" }, { short_description: "New" }, { long_description: "Long" }, { image_url: "b.jpg" }, { gallery: ["c.jpg"] },
    { category: "Drinks" }, { main_category: "bakery" }, { fulfillment_mode: "digital" }, { translations: {} },
    { options: [] }, { options: [{ ...product.options[0], choices: [{ id: "l", name: "Huge", priceDelta: 50 }] }] },
  ])
    assert.equal(productContentChanged({ ...product, ...patch }, product), true, JSON.stringify(patch))
})

test("price, stock, availability, prep time and how it is received stay live", () => {
  for (const patch of [
    {}, { price: 120 }, { stock: 0 }, { available: false }, { sold_out: true }, { sla: "1 h" }, { fulfillment_mode: "pickup" },
    { long_description: "" }, { gallery: null }, { translations: { ru: { short_description: "Горячий", title: "Суп" } } },
    { options: [{ ...product.options[0], choices: [{ id: "l", name: "Large", priceDelta: 70, available: false }] }] },
  ])
    assert.equal(productContentChanged({ ...product, ...patch }, product), false, JSON.stringify(patch))
})

test("services follow the same rule", () => {
  const service = { title: "Call", pricing_type: "fixed", default_duration_minutes: 60, fixed_amount: 50 }
  assert.equal(serviceContentChanged({ ...service, fixed_amount: 80, fulfillment_type: "online" }, service), false)
  assert.equal(serviceContentChanged({ ...service, default_duration_minutes: 30 }, service), true)
})
