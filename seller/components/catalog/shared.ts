import type { ProductOptionGroup } from "@ciuna/shared"
import { CATEGORIES } from "./csv"

export interface Product {
  id: string
  title: string
  short_description: string | null
  long_description: string | null
  category: string
  /** Meal type (Food) or aisle (Mart) the customer app shows the product under. */
  main_category?: string | null
  status: "draft" | "live" | "archived"
  list_price: number | string | null
  sale_price: number | string | null
  fixed_currency: string
  stock_quantity: number | null
  sold_out: boolean
  /** "user_input": the customer enters the amount, between funded_min and funded_max. Absent means a set price. */
  pricing_type?: "fixed" | "user_input" | string | null
  funded_min?: number | string | null
  funded_max?: number | string | null
  default_input_currency?: string | null
  /** Absent on a database without product options: the editor is hidden then. */
  options?: ProductOptionGroup[] | null
  fulfillment_mode: "delivery" | "pickup" | "digital"
  image_url: string | null
  gallery: string[] | null
  translations: Record<string, { title?: string; short_description?: string; long_description?: string }> | null
  review_status: "pending" | "approved" | "rejected" | null
  review_note: string | null
  updated_at?: string | null
}

export interface FulfillmentData {
  pickup: { location: string | null; hours: string | null }
  notes: string | null
  /** Delivery requests: the buyer gives an address and the seller arranges a carrier. Off until the seller turns it on. */
  deliveryRequests?: boolean
  /** Weekly schedule: a missing day is closed; an empty object means no hours are shown. */
  hours?: Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", Array<{ open: string; close: string }>>>
  timeZone?: string
  paused?: boolean
  minOrder?: { amount: number; currency: string | null } | null
  zones: Array<{ id?: string; city: string; district: string; fee: number | string; currency: string; active: boolean; eta_minutes?: number | null }>
}

/** Category list for the merchant's section (service_line comes from the session). Null when the section is unknown. */
export function categoriesFor(line: "food" | "mart" | null | undefined): readonly string[] {
  return line ? CATEGORIES[line] : []
}

export const num = (s: string) => {
  const v = s.trim().replace(",", ".")
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN
}
export const isUserAmount = (p: Pick<Product, "pricing_type">) => p.pricing_type === "user_input"
export const PRODUCTS_KEY = "products"
