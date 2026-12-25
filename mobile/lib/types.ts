export type HubProduct = {
  /** Size, extras and so on; absent until the API sends them. */
  options?: import("@ciuna/shared").ProductOptionGroup[] | null
  /** Food meal type or Mart aisle (hub_products.main_category); null until set. */
  main_category?: string | null
  long_description?: string | null
  fulfillment_mode?: "digital" | "delivery" | "pickup" | null
  require_phone?: boolean | null

  id: string
  title: string
  short_description?: string | null
  category?: string | null
  service_line_slug?: "food" | "mart" | null
  image_url?: string | null
  /** Extra photos from the merchant gallery: urls or { url } objects. */
  gallery?: unknown
  list_price?: number | null
  sale_price?: number | null
  fixed_amount?: number | null
  fixed_currency?: string | null
  default_input_currency?: string | null
  pricing_type?: "fixed" | "user_input"
  fulfillment_type?: string | null
  sla_text?: string | null
  vendor_id?: string | null
  funded_min?: number | null
  funded_max?: number | null
  fee_percent?: number | null
  stock_quantity?: number | null
  sold_out?: boolean | null
  is_featured?: boolean | null
  updated_at?: string
  vendor?: {
    id: string
    name: string
    slug: string
    service_line_slug?: string
    photo_url?: string | null
    is_verified?: boolean
    rating_avg?: number | null
    rating_count?: number
    city?: string | null
    min_order_amount?: number | null
    min_order_currency?: string | null
    hours_configured?: boolean
    is_open?: boolean
    is_paused?: boolean
    delivery_zone_count?: number
    /** The store arranges a carrier for buyers who give an address. */
    delivery_requests?: boolean
    pickup_point_count?: number
    delivery_fee_from?: number | null
    delivery_fee_currency?: string | null
    delivery_eta_min?: number | null
    delivery_eta_max?: number | null
    opens_at?: { day: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"; time: string } | null
    closes_at?: string | null
  } | null
}

export type HubCartItem = {
  id: string
  cart_id: string
  hub_product_id: string
  quantity: number
  product?: HubProduct | null
  unavailable?: boolean
  /** The picks with their names, the raw picks, and the unit price including them (product currency). */
  options?: import("@ciuna/shared").SelectedOption[]
  option_selection?: import("@ciuna/shared").OptionSelection[]
  unit_price?: number | null
}

export type HubCart = {
  id: string
  user_id: string
  service_line_slug: "food" | "mart"
  vendor_id: string
  vendor?: HubProduct["vendor"]
  status: "active" | "converted" | "abandoned"
  items: HubCartItem[]
}

export type HubOrderItem = {
  id: string
  transaction_id: string
  hub_product_id: string | null
  title: string
  unit_price: number
  currency: string
  quantity: number
  line_total: number
}

export type HubVendor = {
  name_translations?: Record<string, string> | null
  /** What a Food store cooks, in the seller's words. */
  cuisine?: string | null
  /** Languages the store serves customers in (`merchants.languages`). */
  languages?: string[]
  id: string
  name: string
  slug: string
  photo_url?: string | null
  short_bio?: string | null
  location?: string | null
  pickup_location?: string | null
  pickup_hours?: string | null
  fulfillment_notes?: string | null
  /** Active pickup points, with their hours text; present on the single-store response. */
  pickup_points?: import("@ciuna/shared").PickupPointInfo[]
  is_verified?: boolean
  service_line_slug?: string
  rating_avg?: number | string | null
  rating_count?: number | null
  /** Hours state computed by the API in the store's own time zone. Not shown when hours_configured is false. */
  hours_configured?: boolean
  is_open?: boolean
  is_paused?: boolean
    /** Communities the store serves (ids in packages/shared/src/hub/communities.ts). */
    communities?: string[]
    delivery_zone_count?: number
    delivery_requests?: boolean
    pickup_point_count?: number
    /** City/district pairs the store delivers to (from its active zones). */
    delivery_areas?: { city: string; district: string }[]
    delivery_fee_from?: number | null
    delivery_fee_currency?: string | null
    delivery_eta_min?: number | null
    delivery_eta_max?: number | null
  opens_at?: { day: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"; time: string } | null
  closes_at?: string | null
  min_order_amount?: number | null
  min_order_currency?: string | null
  cover_url?: string | null
  /** 0 none, 1 individual, 2 registered business. */
  verification_tier?: number
}

export type CombinedTransaction = {
  marketplace_order?: { id: string; line: string; payment_state: string; fulfillment_state: string; fulfillment_mode?: string; booking_start?: string | null; booking_zone?: string | null } | null
  id?: string
  transaction_id: string
  user_id?: string
  type?: string | null
  status?: string | null
  created_at?: string
  updated_at?: string
  completed_at?: string | null
  failure_reason?: string | null
  reference?: string | null
  transaction_source?: string | null
  hub_snapshot?: Record<string, unknown> | null
  hub_product_category?: string | null
  hub_order_items?: HubOrderItem[]
  hub_fee_amount?: number | null
  hub_product_id?: string | null
  payment_provider?: "manual" | "yookassa" | "bitbanker" | null
  gateway_status?: string | null
  gateway_confirmation_url?: string | null
  send_amount?: number
  send_currency?: string
  receive_amount?: number
  receive_currency?: string
  total_amount?: number
  fee_amount?: number
  fee_type?: string | null
  exchange_rate?: number
  fulfillment_type?: string | null
  logistics_fee_amount?: number | null
  delivery_address_line?: string | null
  delivery_phone?: string | null
  contact_name?: string | null
  contact_phone?: string | null
  receipt_url?: string | null
  receipt_filename?: string | null
  recipient_id?: string | null
  /** Deadline to pay an online transfer (null for manual transfers and before payment-expiry.sql has run). */
  payment_expires_at?: string | null
  rate_locked_until?: string | null
  settlement_metadata?: { repricing?: { originalReceive: number; receive: number; currency: string } } | null
  /** When each status was reached (empty until transfer-events.sql has run). */
  events?: { status: string; created_at: string }[]
  recipient?: {
    full_name?: string
    account_number?: string
    bank_name?: string
  } | null
}

export type CurrencyRow = {
  code: string
  name?: string
  symbol?: string
  flag_svg?: string
  can_send?: boolean
  can_receive?: boolean
}

export type RecipientRow = {
  id: string
  full_name: string
  account_number?: string
  bank_name?: string
  currency?: string
  phone_number?: string
  routing_number?: string
  sort_code?: string
  iban?: string
  swift_bic?: string
  address_line1?: string
  address_line2?: string
  city?: string
  state?: string
  postal_code?: string
  transfer_type?: "ACH" | "Wire" | null
  checking_or_savings?: "checking" | "savings" | null
}

export type ExpertProfile = {
  name_translations?: Record<string, string> | null
  intro_video_url?: string | null
  id: string
  slug: string | null
  display_name: string
  headline?: string | null
  bio?: string | null
  category?: string | null
  /** One of the eight needs set in Office (expert_profiles.main_category); null until set. */
  main_category?: string | null
  image_url?: string | null
  pricing_hint?: string | null
  from_price?: { amount: number; currency: string; per: "hour" | null } | { quote: true } | null
  /** Earliest bookable time (ISO). Shown in the viewer's own time zone. */
  next_available_at?: string | null
  service_area?: string | null
  meeting_hint?: string | null
  rating_avg?: number | string | null
  rating_count?: number | null
  languages?: string[]
  time_zone?: string
  credentials?: { title: string; issuer?: string; year?: number }[]
  years_experience?: number | null
  is_verified?: boolean
  verification_tier?: number
  created_at?: string
}

export type ExpertCatalogService = {
  id: string
  title: string
  short_description?: string | null
  image_url?: string | null
  fulfillment_type?: string | null
  meeting_instructions?: string | null
  pricing_type?: string
  hourly_rate?: number | null
  hourly_currency?: string | null
  fixed_amount?: number | null
  fixed_currency?: string | null
  package_label?: string | null
  default_duration_minutes?: number | null
  expert: {
    id: string
    slug?: string | null
    display_name: string
    image_url?: string | null
    category?: string | null
    main_category?: string | null
    is_verified?: boolean
    city?: string | null
  }
}

export type ExpertService = {
  id: string
  title: string
  short_description?: string | null
  image_url?: string | null
  fulfillment_type?: string | null
  pricing_type?: string
  hourly_rate?: number | null
  hourly_currency?: string | null
  fixed_amount?: number | null
  fixed_currency?: string | null
  package_label?: string | null
  default_duration_minutes?: number | null
}

export type ExpertSlot = {
  id: string
  slot_start: string
  slot_end: string
  status?: string
}
