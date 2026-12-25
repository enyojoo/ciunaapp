import { inRegion } from "@/lib/office/regions"
import { isListingVisible, visibleListings } from "@/lib/listing-gate"
import { createHash } from "node:crypto"
import { storeClosedState } from "@/lib/merchant/storefront"
import {
  marketplaceTotals,
  type MarketplaceQuote,
  type MarketplacePreviewInput,
  type MarketplaceSubmit,
  type MarketplaceLineItem,
  type FulfillmentMode,
  type MarketplaceOrder,
  type MarketplaceMethod,
  DELIVERY_WINDOWS,
} from "@ciuna/shared"
import { createServerClient } from "@/lib/supabase"
import { generateTransactionId } from "@/lib/transaction-id"
import { isYooKassaConfigured } from "@/lib/yookassa"
import { cityPaused, loadCities } from "@/lib/platform-lists"
import { optionsLabel, OptionError, pickOptions } from "@/lib/product-options"
import { loadActivePoints, toPointInfo, toSlotSettings, type PickupPointRow } from "./pickup-points"
import { findSlot, hasSlots } from "./pickup-slots"

export const db = () => createServerClient()
export class MarketplaceError extends Error {
  constructor(
    public code: string,
    public status = 409,
    public details?: Record<string, unknown>,
  ) {
    super(code)
  }
}
export function assert(condition: unknown, code: string, status = 409): asserts condition {
  if (!condition) throw new MarketplaceError(code, status)
}
export function check(error: { message: string } | null) {
  if (error) {
    const match = error.message.match(/\b[A-Z][A-Z_]{3,}\b/)
    throw new MarketplaceError(match?.[0] || "MARKETPLACE_UNAVAILABLE", match ? 409 : 503)
  }
}
function canonical(value: any): any {
  return Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .filter((k) => value[k] !== undefined)
            .map((k) => [k, canonical(value[k])]),
        )
      : value
}
export const hash = (value: unknown) =>
  createHash("sha256")
    .update(JSON.stringify(canonical(value)))
    .digest("hex")
/** Marketplace purchase lines. Office Settings → Hub service lines (`is_enabled`) is the product switch. */
const MARKETPLACE_LINES = new Set(["food", "mart", "experts"])

/** Food, Mart, and Experts may check out. Office `hub_service_lines.is_enabled` is the switch. */
export function envAllowsLine(line: string) {
  return MARKETPLACE_LINES.has(line)
}

/** @deprecated use envAllowsLine / lineCheckoutEnabled — empty env now means on, not off */
export function enabled(line: string) {
  return envAllowsLine(line)
}

export async function lineCheckoutEnabled(line: string) {
  if (!envAllowsLine(line)) return false
  const { data, error } = await db()
    .from("hub_service_lines")
    .select("is_enabled")
    .eq("slug", line)
    .maybeSingle()
  check(error)
  if (!data) return true
  return Boolean(data.is_enabled)
}

export async function requireEnabled(line: string) {
  assert(await lineCheckoutEnabled(line), "CHECKOUT_UNAVAILABLE", 503)
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function validId(id: unknown) {
  assert(typeof id === "string" && uuid.test(id), "INVALID_ID", 400)
  return id
}
async function row(table: string, id: string) {
  const { data, error } = await db().from(table).select("*").eq("id", validId(id)).maybeSingle()
  check(error)
  assert(data, "NOT_FOUND", 404)
  return data
}
export async function methods(
  currency: string,
  productCurrency = currency,
): Promise<{ options: MarketplaceMethod[]; rows: Record<string, unknown> }> {
  const { data, error } = await db()
    .from("payment_methods")
    .select("*")
    .eq("status", "active")
    .eq("currency", currency)
  check(error)
  const rows = (data || []).filter((m) => (!m.provider || m.provider === "manual") && inRegion(m.regions))
  const options: MarketplaceMethod[] = rows.map((m) => ({
    id: m.id,
    rail: "manual",
    name: m.name,
    currency,
    instructions: Object.fromEntries(
      [
        "name",
        "type",
        "instructions",
        "account_name",
        "account_number",
        "bank_name",
        "routing_number",
        "sort_code",
        "iban",
        "swift_bic",
        "qr_code_data",
        "reference_format",
        "crypto_asset",
        "crypto_network",
        "wallet_address",
      ]
        .filter((k) => m[k] != null)
        .map((k) => [k, m[k]]),
    ),
  }))
  if (currency === "RUB" && isYooKassaConfigured())
    options.unshift({ id: "yookassa", rail: "yookassa", name: "YooKassa", currency, instructions: {} })
  return { options, rows: Object.fromEntries(rows.map((r) => [r.id, r])) }
}

/**
 * What a product allows. `pickup` is pickup only; `delivery` is any physical way the store offers (pickup, a delivery request,
 * or its own delivery zones), so the buyer chooses at checkout; anything else (digital) stands alone.
 */
export function modesOfProduct(mode: string): FulfillmentMode[] {
  if (mode === "pickup") return ["pickup"]
  if (mode === "delivery") return ["pickup", "delivery_request", "delivery"]
  return [mode as FulfillmentMode]
}

/** Two products can share a cart when at least one way of receiving them is common (a pickup-only product with a deliver-or-collect product: pickup). */
export function modesOverlap(a: string, b: string): boolean {
  const mine = modesOfProduct(a)
  return modesOfProduct(b).some((m) => mine.includes(m))
}

/**
 * The ways a cart can be received: what every product allows, narrowed to what the store offers
 * (an active pickup point, delivery requests switched on, an active zone in the product currency).
 */
export function storeModes(
  allowed: FulfillmentMode[],
  store: { pickupPoints: number; deliveryRequests: boolean; zones: number },
): FulfillmentMode[] {
  const offered = allowed.filter((m) =>
    m === "pickup" ? store.pickupPoints > 0 : m === "delivery_request" ? store.deliveryRequests : m === "delivery" ? store.zones > 0 : true,
  )
  if (offered.length) return offered
  // Nothing matches: a delivery product keeps its own mode so checkout can say it cannot deliver here; pickup-only has nothing to show.
  assert(!allowed.includes("pickup") || allowed.includes("delivery"), "PICKUP_UNAVAILABLE")
  return allowed.includes("delivery") ? ["delivery"] : allowed
}

export async function buildQuote(userId: string, input: MarketplacePreviewInput) {
  assert(input?.source && ["cart", "product", "expert"].includes(input.source.kind), "INVALID_SOURCE", 400)
  let products: any[] = [],
    lines: MarketplaceLineItem[] = [],
    vendor: any = null,
    cart: any = null,
    slot: any = null,
    service: any = null,
    profile: any = null
  let allowed: FulfillmentMode[] | null = null
  let points: PickupPointRow[] = []
  let line: "food" | "mart" | "experts" = "mart",
    currency = "",
    modes: FulfillmentMode[] = [],
    requirePhone = false,
    instructions = ""
  const productVersions: Record<string, string> = {}
  if (input.source.kind === "expert") {
    slot = await row("expert_service_slots", input.source.expertServiceSlotId)
    service = await row("expert_services", slot.expert_service_id)
    profile = await row("expert_profiles", service.expert_profile_id)
    assert(service.is_published && profile.is_published, "CATALOG_UNAVAILABLE")
    assert(await isListingVisible(db(), "expert_services", service), "CATALOG_UNAVAILABLE")
    assert(
      slot.status === "available" &&
        Date.parse(slot.slot_start) > Date.now() + service.booking_lead_minutes * 60000,
      "SLOT_UNAVAILABLE",
    )
    assert(service.pricing_type !== "quote", "QUOTE_NOT_PAYABLE")
    const { data: heldSlot, error: heldError } = await db()
      .from("marketplace_reservations")
      .select("id")
      .eq("slot_id", slot.id)
      .or(`state.eq.consumed,and(state.eq.held,expires_at.gt.${new Date().toISOString()})`)
    check(heldError)
    assert(!heldSlot?.length, "SLOT_UNAVAILABLE")
    const duration = (Date.parse(slot.slot_end) - Date.parse(slot.slot_start)) / 60000
    assert(
      duration > 0 &&
        (!service.min_session_minutes || duration >= service.min_session_minutes) &&
        (!service.max_session_minutes || duration <= service.max_session_minutes),
      "INVALID_DURATION",
    )
    const amount =
      service.pricing_type === "hourly"
        ? (Number(service.hourly_rate) * duration) / 60
        : Number(service.fixed_amount)
    currency = String(
      service.pricing_type === "hourly" ? service.hourly_currency : service.fixed_currency,
    ).toUpperCase()
    lines = [
      {
        id: service.id,
        title: `${profile.display_name} · ${service.title}`,
        quantity: 1,
        unitPrice: amount,
        feePercent: 0,
        fields: [],
      },
    ]
    line = "experts"
    requirePhone = true
    modes =
      service.fulfillment_type === "both"
        ? ["online_appointment", "in_person_appointment"]
        : [service.fulfillment_type === "in_person" ? "in_person_appointment" : "online_appointment"]
    instructions = service.meeting_instructions || profile.meeting_hint || ""
  } else {
    if (input.source.kind === "cart") {
      cart = await row("hub_carts", input.source.cartId)
      assert(cart.user_id === userId, "NOT_FOUND", 404)
      assert(cart.status === "active", "CART_CONVERTED")
      const { data: items, error } = await db()
        .from("hub_cart_items")
        .select("*")
        .eq("cart_id", cart.id)
        .order("hub_product_id")
        .order("id")
      check(error)
      assert(items?.length, "EMPTY_ORDER")
      const results = await Promise.all(
        items.map(async (i) => ({ ...(await row("hub_products", i.hub_product_id)), quantity: i.quantity, picks: i.options, picksKey: i.options_key || "" })),
      )
      products = results
      vendor = await row("hub_vendors", cart.vendor_id)
    } else {
      products = [{ ...(await row("hub_products", input.source.hubProductId)), quantity: 1, picks: input.source.options }]
      if (products[0].vendor_id) vendor = await row("hub_vendors", products[0].vendor_id)
    }
    if (vendor) assert(vendor.is_published, "CATALOG_UNAVAILABLE")
    assert((await visibleListings(db(), "hub_products", products)).length === products.length, "CATALOG_UNAVAILABLE")
    for (const p of products) {
      assert(
        p.status === "live" && !p.sold_out && (p.stock_quantity == null || p.stock_quantity >= p.quantity),
        "OUT_OF_STOCK",
      )
      assert(p.service_line_slug === "food" || p.service_line_slug === "mart", "CATALOG_UNAVAILABLE")
      if (vendor) assert(vendor.service_line_slug === p.service_line_slug, "CATALOG_UNAVAILABLE")
      assert(p.fulfillment_mode, "FULFILLMENT_REVIEW_REQUIRED")
      if (cart)
        assert(
          p.vendor_id === cart.vendor_id &&
            p.service_line_slug === cart.service_line_slug &&
            p.pricing_type === "fixed",
          "INCOMPATIBLE_CART",
        )
      assert(p.vendor_id || p.fulfillment_mode === "digital", "VENDOR_REQUIRED")
      let amount = Number(p.sale_price ?? p.list_price ?? p.fixed_amount)
      if (p.pricing_type === "user_input") {
        amount = input.source.kind === "product" ? Number(input.source.fundedAmount) : NaN
        assert(
          Number.isFinite(amount) &&
            amount > 0 &&
            (p.funded_min == null || amount >= p.funded_min) &&
            (p.funded_max == null || amount <= p.funded_max),
          "AMOUNT_REQUIRED",
          400,
        )
      }
      const cur = String(
        p.pricing_type === "fixed" ? p.fixed_currency : p.default_input_currency,
      ).toUpperCase()
      assert(!currency || cur === currency, "MIXED_CURRENCY")
      currency = cur
      const productModes = modesOfProduct(p.fulfillment_mode)
      allowed = allowed ? allowed.filter((m) => productModes.includes(m)) : productModes
      assert(allowed.length > 0, "MIXED_FULFILLMENT")
      requirePhone ||= p.require_phone ?? p.fulfillment_mode !== "digital"
      productVersions[p.id] = p.updated_at
      let picked: ReturnType<typeof pickOptions>
      try {
        picked = pickOptions(p.pricing_type === "fixed" ? p.options : [], p.picks)
      } catch (e) {
        if (e instanceof OptionError) throw new MarketplaceError(e.code, 409)
        throw e
      }
      // An item picked before the seller changed the options no longer means the same thing.
      assert(!cart || picked.key === p.picksKey, "OPTION_UNAVAILABLE")
      amount = Math.round((amount + picked.delta) * 100) / 100
      assert(amount > 0, "OPTION_UNAVAILABLE")
      lines.push({
        id: picked.key ? `${p.id}:${picked.key}` : p.id,
        productId: p.id,
        title: picked.key ? `${p.title} (${optionsLabel(picked.selected)})` : p.title,
        quantity: p.quantity,
        unitPrice: amount,
        feePercent: Number(p.fee_percent || 0),
        fields: p.form_schema || [],
        ...(picked.key ? { options: picked.selected } : {}),
      })
    }
    const { data: holds, error: holdError } = await db()
      .from("marketplace_reservations")
      .select("product_id,quantity")
      .in(
        "product_id",
        products.map((p) => p.id),
      )
      .eq("state", "held")
      .gt("expires_at", new Date().toISOString())
    check(holdError)
    for (const p of products) {
      const reserved = (holds || [])
        .filter((h) => h.product_id === p.id)
        .reduce((n, h) => n + Number(h.quantity), 0)
      const wanted = products.filter((x) => x.id === p.id).reduce((n, x) => n + Number(x.quantity), 0)
      assert(p.stock_quantity == null || p.stock_quantity - reserved >= wanted, "OUT_OF_STOCK")
    }
    line = products[0].service_line_slug
    instructions = vendor?.fulfillment_notes || ""
    const physical = (allowed || []).some((m) => m === "pickup" || m === "delivery" || m === "delivery_request")
    if (vendor && physical) {
      points = await loadActivePoints(vendor.id)
      const { count: zoneCount, error: zoneCountError } = await db()
        .from("marketplace_zones")
        .select("id", { count: "exact", head: true })
        .eq("vendor_id", vendor.id)
        .eq("active", true)
        .eq("currency", currency)
      check(zoneCountError)
      // A store whose every delivery city Office has paused takes no delivery requests.
      let deliveryRequests = vendor.delivery_requests_enabled === true
      if (deliveryRequests && vendor.delivery_request_cities?.length) {
        const { cities: list } = await loadCities(db())
        deliveryRequests = vendor.delivery_request_cities.some((c: unknown) => !cityPaused(String(c), list))
      }
      modes = storeModes(allowed!, { pickupPoints: points.length, deliveryRequests, zones: zoneCount ?? 0 })
    } else modes = allowed || []
  }
  const fulfillmentMode = input.fulfillmentMode || modes[0]
  assert(modes.includes(fulfillmentMode), "INVALID_FULFILLMENT", 400)
  // Pickup: the chosen point (the only one, when the store has one) and the chosen slot, if the point has slots.
  let point: PickupPointRow | undefined
  let slotStart: string | undefined, slotEnd: string | undefined
  if (fulfillmentMode === "pickup") {
    point = input.pickupPointId ? points.find((x) => x.id === input.pickupPointId) : points.length === 1 ? points[0] : undefined
    assert(!input.pickupPointId || point, "PICKUP_UNAVAILABLE")
    if (point && input.pickupSlotStart) {
      const found = findSlot(toSlotSettings(point), input.pickupSlotStart, Date.now())
      assert(found, "SLOT_UNAVAILABLE")
      slotStart = found.start
      slotEnd = found.end
    }
  }
  const pointInfo = point ? toPointInfo(point) : undefined
  const pickupLocation = pointInfo?.address
  const pickupHours = pointInfo?.hoursText
  if (pointInfo) instructions = [pointInfo.address, pointInfo.hoursText, pointInfo.note, instructions].filter(Boolean).join("\n")
  const fulfillmentNotes = vendor?.fulfillment_notes ? String(vendor.fulfillment_notes) : undefined
  const { data: zoneRows, error: zoneError } = vendor
    ? await db().from("marketplace_zones").select("*").eq("vendor_id", vendor.id).eq("active", true)
    : { data: [], error: null }
  check(zoneError)
  const { cities } = zoneRows?.length || vendor?.delivery_request_cities?.length ? await loadCities(db()) : { cities: [] }
  const zones = (zoneRows || []).filter((z) => z.currency === currency && !cityPaused(z.city, cities))
  const zone = zones.find((z) => z.id === input.deliveryZoneId)
  if (input.deliveryZoneId) assert(zone, "DELIVERY_UNAVAILABLE")
  // Items priced in another currency are paid online in rubles at the active RUB rate, when YooKassa is on and that rate exists.
  let payCurrency = String(input.payCurrency || "").toUpperCase()
  if (!payCurrency) {
    payCurrency = currency
    if (currency !== "RUB" && isYooKassaConfigured()) {
      const rub = await db()
        .from("exchange_rates")
        .select("id")
        .eq("from_currency", "RUB")
        .eq("to_currency", currency)
        .eq("status", "active")
        .maybeSingle()
      check(rub.error)
      if (rub.data) payCurrency = "RUB"
    }
  }
  let rate: any = { rate: 1, fee_type: "free", fee_amount: 0 }
  if (payCurrency !== currency) {
    const result = await db()
      .from("exchange_rates")
      .select("*")
      .eq("from_currency", payCurrency)
      .eq("to_currency", currency)
      .eq("status", "active")
      .maybeSingle()
    check(result.error)
    assert(result.data, "RATE_UNAVAILABLE")
    rate = result.data
  }
  const available = await methods(payCurrency, currency)
  const { data: payRows, error: payErr } = await db()
    .from("payment_methods")
    .select("currency,provider")
    .eq("status", "active")
  check(payErr)
  const { data: corridors, error: rateErr } = await db()
    .from("exchange_rates")
    .select("from_currency")
    .eq("to_currency", currency)
    .eq("status", "active")
  check(rateErr)
  const payCurrencies = [
    ...new Set([
      currency,
      ...(isYooKassaConfigured() && (corridors || []).some((r) => r.from_currency === "RUB") ? ["RUB"] : []),
      ...(payRows || [])
        .filter(
          (m) =>
            (!m.provider || m.provider === "manual") &&
            (corridors || []).some((r) => r.from_currency === m.currency),
        )
        .map((m) => String(m.currency)),
    ]),
  ]
  const totals = marketplaceTotals({
    lines,
    productCurrency: currency,
    payCurrency,
    rate: Number(rate.rate),
    deliveryFee: fulfillmentMode === "delivery" ? Number(zone?.fee || 0) : 0,
    corridorFeeType: rate.fee_type,
    corridorFeeAmount: Number(rate.fee_amount || 0),
  })
  // The minimum only applies to delivery (zone delivery and delivery requests), and only when it is set in the same currency as the products.
  const minAmount = vendor?.min_order_amount != null ? Number(vendor.min_order_amount) : null
  const minOrder =
    minAmount != null && (fulfillmentMode === "delivery" || fulfillmentMode === "delivery_request") && vendor?.min_order_currency === currency
      ? { amount: minAmount, currency, met: totals.subtotal >= minAmount }
      : undefined
  const storeClosed = vendor ? storeClosedState(vendor) : undefined
  const snapshot: Omit<MarketplaceQuote, "id" | "expiresAt"> = {
    source: input.source,
    line,
    title: vendor ? `${vendor.name} · ${lines.length}` : lines[0].title,
    lines,
    totals,
    modes,
    fulfillmentMode,
    zones: zones.map((z) => ({
      id: z.id,
      city: z.city,
      district: z.district,
      fee: Number(z.fee),
      currency: z.currency,
      ...(z.eta_minutes != null ? { etaMinutes: Number(z.eta_minutes) } : {}),
    })),
    deliveryZoneId: zone?.id,
    requirePhone,
    methods: available.options,
    payCurrencies,
    instructions,
    ...(pickupLocation ? { pickupLocation } : {}),
    ...(pickupHours ? { pickupHours } : {}),
    // The store's slug lets the checkout ask for pickup slots without being told which store it is.
    ...(vendor?.slug ? { vendorSlug: String(vendor.slug) } : {}),
    ...(points.length && modes.includes("pickup") ? { pickupPoints: points.map(toPointInfo) } : {}),
    ...(point ? { pickupPointId: point.id, pickupPointName: point.name, pickupTimeZone: point.time_zone } : {}),
    ...(slotStart ? { pickupSlotStart: slotStart, pickupSlotEnd: slotEnd } : {}),
    ...(fulfillmentNotes ? { fulfillmentNotes } : {}),
    ...(slot ? { slotStart: slot.slot_start, slotEnd: slot.slot_end, timezone: service.timezone } : {}),
    fulfillmentMinutes: Math.max(
      1,
      ...products.map((p) => {
        const m = /^(\d+):(\d{2}):(\d{2})$/.exec(p.sla_text || "")
        return m ? Math.ceil(Number(m[1]) * 60 + Number(m[2]) + Number(m[3]) / 60) : 60
      }),
    ),
    ...(Array.isArray(vendor?.delivery_request_cities) && vendor.delivery_request_cities.length ? { serviceCities: vendor.delivery_request_cities.map(String).filter((c: string) => !cityPaused(c, cities)) } : {}),
    ...(profile?.city ? { meetingCity: String(profile.city) } : {}),
    ...(minOrder ? { minOrder } : {}),
    ...(storeClosed ? { storeClosed } : {}),
    checkoutReady:
      (await lineCheckoutEnabled(line)) &&
      available.options.length > 0 &&
      (fulfillmentMode !== "delivery" || !!zone) &&
      (fulfillmentMode !== "pickup" || (!!point && (!hasSlots(point.schedule || {}) || !!slotStart))) &&
      (minOrder?.met ?? true) &&
      !storeClosed,
  }
  return {
    snapshot,
    input,
    ownerTeam: vendor?.owner_team || products[0]?.owner_team || "operations",
    productVersions,
    vendorId: vendor?.id,
    vendorVersion: vendor?.updated_at,
    cartId: cart?.id,
    cartItems: products
      // Same order as marketplace_create_order compares them: product, then options.
      .map((p) => ({ id: p.id as string, quantity: p.quantity, ...(p.picksKey ? { options: p.picksKey as string } : {}) }))
      .sort((a, b) => a.id.localeCompare(b.id) || (a.options || "").localeCompare(b.options || "")),
    slotId: slot?.id,
    profileId: profile?.id,
    serviceVersion: service?.updated_at,
    profileVersion: profile?.updated_at,
    leadMinutes: service?.booking_lead_minutes,
    cutoffMinutes: service?.payment_cutoff_minutes,
    pricingType: service?.pricing_type,
    zoneRow: zone,
    methodRows: available.rows,
    rateRow: payCurrency !== currency ? rate : undefined,
  }
}
export async function preview(userId: string, input: MarketplacePreviewInput): Promise<MarketplaceQuote> {
  const payload = await buildQuote(userId, input)
  const expires = new Date(Date.now() + 5 * 60000).toISOString()
  const { data, error } = await db()
    .from("marketplace_quotes")
    .insert({ user_id: userId, payload, expires_at: expires })
    .select("id")
    .single()
  check(error)
  return { ...payload.snapshot, id: data!.id, expiresAt: expires }
}
export async function submit(user: { id: string; email: string }, body: MarketplaceSubmit) {
  validId(body.quoteId)
  assert(
    typeof body.idempotencyKey === "string" &&
      body.idempotencyKey.length >= 8 &&
      body.idempotencyKey.length <= 128,
    "INVALID_IDEMPOTENCY_KEY",
    400,
  )
  const requestHash = hash(body)
  const { data: existing, error: existingErr } = await db()
    .from("marketplace_orders")
    .select("id,request_hash")
    .eq("user_id", user.id)
    .eq("request_key", body.idempotencyKey)
    .maybeSingle()
  check(existingErr)
  if (existing) {
    assert(existing.request_hash === requestHash, "IDEMPOTENCY_CONFLICT")
    return existing.id as string
  }
  const q = await row("marketplace_quotes", body.quoteId)
  assert(q.user_id === user.id, "NOT_FOUND", 404)
  assert(Date.parse(q.expires_at) > Date.now(), "QUOTE_EXPIRED")
  const snapshot = q.payload.snapshot as MarketplaceQuote
  await requireEnabled(snapshot.line)
  const fresh = await buildQuote(user.id, q.payload.input)
  // Checked on the fresh quote: the store may have closed since the customer opened checkout.
  assert(!fresh.snapshot.storeClosed, "STORE_CLOSED")
  assert(hash(fresh) === hash(q.payload), "PRICE_CHANGED")
  assert(snapshot.minOrder?.met ?? true, "BELOW_MINIMUM_ORDER")
  assert(snapshot.checkoutReady, "CHECKOUT_UNAVAILABLE")
  assert(
    typeof body.contactName === "string" &&
      body.contactName.trim().length > 0 &&
      body.contactName.length <= 200,
    "CONTACT_NAME_REQUIRED",
    400,
  )
  assert(
    !snapshot.requirePhone || (typeof body.contactPhone === "string" && body.contactPhone.trim().length >= 5),
    "CONTACT_PHONE_REQUIRED",
    400,
  )
  assert(user.email, "EMAIL_REQUIRED", 400)
  let address = body.deliveryAddressLine?.trim() || ""
  if (snapshot.fulfillmentMode === "delivery") {
    const zone = snapshot.zones.find((z) => z.id === snapshot.deliveryZoneId)
    assert(zone, "DELIVERY_UNAVAILABLE")
    if (body.deliveryAddressId) {
      const saved = await row("delivery_addresses", body.deliveryAddressId)
      assert(saved.user_id === user.id && !saved.archived_at, "NOT_FOUND", 404)
      // Explicit selection in preview supplies the structured zone for old free-text addresses.
      address = saved.address_line
      const { error } = await db()
        .from("delivery_addresses")
        .update({ city: zone.city, district: zone.district })
        .eq("id", saved.id)
        .eq("user_id", user.id)
      check(error)
    }
    assert(address.length >= 5 && address.length <= 2000, "ADDRESS_REQUIRED", 400)
  } else if (snapshot.fulfillmentMode === "delivery_request") {
    if (body.deliveryAddressId) {
      const saved = await row("delivery_addresses", body.deliveryAddressId)
      assert(saved.user_id === user.id && !saved.archived_at, "NOT_FOUND", 404)
      assert(!saved.city || !cityPaused(saved.city, (await loadCities(db())).cities), "DELIVERY_UNAVAILABLE")
      address = saved.address_line
    }
    assert(address.length >= 5 && address.length <= 2000, "ADDRESS_REQUIRED", 400)
  } else address = ""
  assert(body.deliveryWindow == null || DELIVERY_WINDOWS.includes(body.deliveryWindow), "INVALID_DELIVERY_WINDOW", 400)
  for (const line of snapshot.lines) {
    const answers = body.lineFormAnswers?.[line.id] || {}
    assert(!Array.isArray(answers) && typeof answers === "object", "INVALID_FORM", 400)
    assert(
      Object.keys(answers).every((k) => line.fields.some((f) => f.key === k)),
      "INVALID_FORM",
      400,
    )
    for (const f of line.fields) {
      const value = answers[f.key]
      if (value == null || value === "") {
        assert(!f.required, "FORM_REQUIRED", 400)
        continue
      }
      assert(
        f.type === "number"
          ? typeof value === "number" && Number.isFinite(value)
          : typeof value === "string" && value.length <= 4000,
        "INVALID_FORM",
        400,
      )
      if (f.type === "select")
        assert(
          f.options?.some((o) => o.value === value),
          "INVALID_FORM",
          400,
        )
      if (f.type === "url") assert(/^https:\/\//.test(String(value)), "INVALID_FORM", 400)
    }
  }
  assert(body.rail === "manual" || body.rail === "yookassa", "INVALID_PAYMENT_METHOD", 400)
  if (body.rail === "manual") validId(body.paymentMethodId)
  else assert(!body.paymentMethodId, "INVALID_PAYMENT_METHOD", 400)
  const contact = {
    contactName: body.contactName.trim(),
    contactPhone: body.contactPhone?.trim() || null,
    contactEmail: user.email,
    deliveryAddressLine: address || null,
    ...(snapshot.fulfillmentMode === "delivery_request"
      ? { deliveryWindow: body.deliveryWindow || "any", deliveryNote: String(body.deliveryNote || "").trim().slice(0, 500) }
      : {}),
    note: String(body.note || "").slice(0, 4000),
    lineFormAnswers: body.lineFormAnswers || {},
  }
  const { data, error } = await db().rpc("marketplace_create_order", {
    p_user: user.id,
    p_quote: body.quoteId,
    p_key: body.idempotencyKey,
    p_hash: requestHash,
    p_contact: contact,
    p_rail: body.rail,
    p_method: body.paymentMethodId || null,
    p_mode: body.gatewayMode || "embedded",
    p_public: generateTransactionId(),
  })
  check(error)
  return data as string
}
/** Runs one of the pickup and delivery-request functions and turns a database error into a MarketplaceError code. */
export async function callOrderFunction(fn: "marketplace_pickup_ready" | "marketplace_handover" | "marketplace_arrange_delivery" | "marketplace_add_note" | "marketplace_event", args: Record<string, unknown>) {
  const result = await db().rpc(fn, args)
  check(result.error)
}
export async function transition(
  orderId: string,
  action: string,
  actor: string | null,
  data: Record<string, unknown> = {},
) {
  const result = await db().rpc("marketplace_transition", {
    p_order: orderId,
    p_action: action,
    p_actor: actor,
    p_data: data,
  })
  check(result.error)
}
export async function getOrder(id: string, userId?: string, admin = false): Promise<MarketplaceOrder> {
  let query = db().from("marketplace_orders").select("*")
  query = uuid.test(id) ? query.eq("id", id) : query.eq("public_id", id.toUpperCase())
  if (!admin) query = query.eq("user_id", userId!)
  const { data: order, error } = await query.maybeSingle()
  check(error)
  assert(order, "ORDER_NOT_FOUND", 404)
  const [a, e] = await Promise.all([
    db()
      .from("marketplace_attempts")
      .select(
        "id,rail,state,confirmation_mode,confirmation_token,confirmation_url,native_payment_type,instructions,proof_path,active,method_id,created_at",
      )
      .eq("order_id", order.id)
      .order("created_at", { ascending: false }),
    db()
      .from("marketplace_events")
      .select("id,kind,created_at,message,customer_visible,actor_id,details")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false }),
  ])
  check(a.error)
  check(e.error)
  const extras = await orderExtras(order, (a.data || []) as { method_id?: string | null; rail?: string; active?: boolean }[])
  const canCancel = ["awaiting_payment", "awaiting_acceptance"].includes(order.fulfillment_state)
  const nextAction =
    order.fulfillment_state === "cancelled"
      ? order.payment_state === "refund_pending"
        ? "refund"
        : "none"
      : order.payment_state === "paid"
        ? "track"
        : order.payment_state === "processing"
          ? "checking"
          : order.payment_state === "expired"
            ? "review"
            : ["refund_pending", "refunded"].includes(order.payment_state)
              ? "refund"
              : "pay"
  // Never return quote internals, encrypted replay data, provider credentials, or internal events.
  return {
    ...order,
    attempts: a.data || [],
    events: (e.data || [])
      .filter((ev) => admin || ev.customer_visible)
      .map((ev) =>
        admin ? ev : { id: ev.id, kind: ev.kind, created_at: ev.created_at, message: ev.message },
      ),
    canCancel,
    nextAction,
    ...extras,
  } as MarketplaceOrder
}

/** Payment method name, product photos and refund for the order screen. Each is optional: a failed lookup only hides it. */
async function orderExtras(
  order: { id: string; fulfillment_mode?: string; snapshot?: { methods?: { id: string; rail: string; name: string }[]; lines?: { productId?: string }[] } },
  attempts: { method_id?: string | null; rail?: string; active?: boolean }[],
): Promise<Pick<MarketplaceOrder, "paymentMethodName" | "lineImages" | "refund" | "delivery">> {
  const methods = order.snapshot?.methods || []
  const att = attempts.find((x) => x.active) || attempts[0]
  const method = att ? methods.find((m) => m.id === att.method_id) || methods.find((m) => m.rail === att.rail) : undefined
  const productIds = [...new Set((order.snapshot?.lines || []).map((l) => l.productId).filter((v): v is string => typeof v === "string" && uuid.test(v)))]
  const [products, refunds, arrangement] = await Promise.all([
    productIds.length ? db().from("hub_products").select("id,image_url").in("id", productIds) : Promise.resolve({ data: [] as { id: string; image_url: string | null }[], error: null }),
    db().from("marketplace_refunds").select("amount,currency,state,created_at,completed_at").eq("order_id", order.id).order("created_at", { ascending: false }).limit(1),
    order.fulfillment_mode === "delivery_request"
      ? db().from("marketplace_order_delivery").select("carrier,fee_amount,fee_currency,eta_text,tracking_url,tracking_ref,note,arranged_at,updated_at").eq("order_id", order.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  const d = arrangement.error ? null : (arrangement.data as { carrier: string; fee_amount: number | string | null; fee_currency: string | null; eta_text: string | null; tracking_url: string | null; tracking_ref: string | null; note: string | null; arranged_at: string; updated_at: string } | null)
  const lineImages: Record<string, string> = {}
  for (const p of (products.error ? [] : products.data) || []) if (p.image_url && /^https:\/\//i.test(p.image_url)) lineImages[p.id] = p.image_url
  const r = refunds.error ? null : (refunds.data as { amount: number | string; currency: string; state: "pending" | "completed"; created_at: string; completed_at: string | null }[] | null)?.[0]
  return {
    paymentMethodName: method?.name || null,
    lineImages,
    delivery: d
      ? { carrier: d.carrier, feeAmount: d.fee_amount != null ? Number(d.fee_amount) : null, feeCurrency: d.fee_currency, etaText: d.eta_text, trackingUrl: d.tracking_url, trackingRef: d.tracking_ref, note: d.note, arrangedAt: d.arranged_at, updatedAt: d.updated_at }
      : null,
    refund: r ? { amount: Number(r.amount), currency: r.currency, state: r.state, createdAt: r.created_at, completedAt: r.completed_at } : null,
  }
}
