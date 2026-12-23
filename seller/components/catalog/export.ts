import { CSV_HEADERS, toCsv } from "./csv"
import type { Product } from "./shared"

/** CSV with the same columns as the import template, so an export can be edited and imported back. */
export function exportProducts(products: Product[], fileName = "ciuna-products.csv") {
  // The import template has no customer-entered amounts, so those items cannot round-trip.
  const rows = products.filter((p) => p.pricing_type !== "user_input").map((p) => [
    p.title,
    p.short_description ?? "",
    p.category,
    p.list_price === null || p.list_price === undefined ? "" : String(Number(p.list_price)),
    p.sale_price === null || p.sale_price === undefined ? "" : String(Number(p.sale_price)),
    p.fixed_currency,
    p.stock_quantity === null ? "" : String(p.stock_quantity),
    p.fulfillment_mode,
  ])
  const blob = new Blob(["﻿" + toCsv([[...CSV_HEADERS], ...rows])], { type: "text/csv;charset=utf-8" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  a.click()
  URL.revokeObjectURL(a.href)
}
