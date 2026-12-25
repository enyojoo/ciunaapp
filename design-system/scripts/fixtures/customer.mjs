// Capture-only fixtures for the customer app (mobile/, Expo web). Nothing here is real and nothing is sent anywhere:
// capture-screens.mjs answers every API and Supabase request from this file.
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const now = Date.now()
const iso = (ms = 0) => new Date(now + ms).toISOString()

export const USER_ID = "00000000-0000-4000-8000-000000000001"
export const profile = { id: USER_ID, email: "amara@example.com", first_name: "Amara", last_name: "Okafor", phone: "+79161234567", base_currency: "RUB", avatar_url: null, preferred_language: "en" }
export const authUser = { id: USER_ID, email: profile.email, aud: "authenticated", role: "authenticated", app_metadata: { provider: "email" }, user_metadata: { name: "Amara Okafor", first_name: "Amara", last_name: "Okafor" }, identities: [{ provider: "email" }], created_at: iso(-200 * DAY) }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url")
const exp = Math.floor(now / 1000) + 86400
export const session = { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USER_ID, aud: "authenticated", role: "authenticated", exp, email: profile.email })}.sig`, refresh_token: "capture", expires_at: exp, expires_in: 86400, token_type: "bearer", user: authUser }

const line = (id, slug, title, short_description, sort_order) => ({ id, slug, title, short_description, sort_order, is_enabled: true, icon_url: null, icon_key: null, grid_kind: slug === "send" ? "app_link" : "hub_category", route_path: null, href: null, created_at: iso(-90 * DAY), updated_at: iso(-DAY) })
const serviceLines = [
  line("l1", "food", "Food", "Restaurants near you", 1),
  line("l2", "mart", "Mart", "Foodstuffs and more", 2),
  line("l3", "send", "Send", "Money home", 3),
  line("l4", "assistant", "Assistant", "Send packages and docs", 4),
  line("l5", "experts", "Experts", "Hire stylist, tutor", 5),
  line("l6", "insurance", "Insurance", "Get everyday protection", 6),
  line("l7", "experiences", "Experiences", "Find your next adventure", 7),
  line("l8", "gift-packs", "Gift Packs", "Send gifts to someone", 8),
]
const soonLines = [
  { slug: "move", title: "Move", short_description: "Rides and relocation", icon_url: null },
  { slug: "home", title: "Home", short_description: "Renting, utilities", icon_url: null },
]

const hours = { hours_configured: true, is_open: true, is_paused: false }
const vendor = (id, slug, name, lineSlug, extra) => ({ id, slug, name, service_line_slug: lineSlug, photo_url: null, cover_url: null, is_verified: true, verification_tier: 2, rating_avg: 4.8, rating_count: 126, location: "Moscow", short_bio: "Cooked and packed the same day.", languages: ["en", "ru"], delivery_zone_count: 2, delivery_fee_from: 150, delivery_fee_currency: "RUB", delivery_eta_min: 35, delivery_eta_max: 60, min_order_amount: 500, min_order_currency: "RUB", pickup_point_count: 1, pickup_location: "Tverskaya ul. 12, Moscow", pickup_hours: "Mon to Sat, 10:00 to 20:00", fulfillment_notes: "Orders before 17:00 go out the same day.", communities: [], delivery_areas: [{ city: "Moscow", district: "Center" }], closes_at: "21:00", pickup_points: [{ id: "pp1", name: "Tverskaya 12", address: "Tverskaya ul. 12, Moscow 125009", note: "Ring at the green door.", hoursText: "Mon to Sat, 10:00 to 21:00", slotsRequired: true, timeZone: "Europe/Moscow" }], ...hours, ...extra })
const vendors = [
  vendor("v1", "mama-ts-kitchen", "Mama T's Kitchen", "food", { communities: ["nigerian", "african"] }),
  vendor("v2", "accra-pot", "Accra Pot", "food", { rating_avg: 4.6, rating_count: 58, delivery_fee_from: 200, communities: ["african"] }),
  vendor("v3", "lagos-grill", "Lagos Grill", "food", { rating_avg: 4.5, rating_count: 33, communities: ["nigerian"], is_open: false, opens_at: { day: "fri", time: "11:00" } }),
  vendor("v4", "baraka-mart", "Baraka Mart", "mart", { short_bio: "African and Caribbean groceries.", rating_avg: 4.7, rating_count: 91, communities: ["nigerian", "african", "arab"] }),
  vendor("v5", "digital-desk", "Digital Desk", "mart", { short_bio: "Top-ups and subscriptions.", pickup_points: [], pickup_point_count: 0 }),
  vendor("v6", "golden-wok", "Golden Wok", "food", { short_bio: "Hand-pulled noodles and dumplings.", rating_avg: 4.7, rating_count: 64, communities: ["chinese"] }),
  vendor("v7", "samarkand-kitchen", "Samarkand Kitchen", "food", { short_bio: "Plov, samsa and lagman.", rating_avg: 4.9, rating_count: 120, communities: ["central_asian"] }),
]
const vendorRef = (v) => ({ ...v, service_line_slug: v.service_line_slug })
const product = (id, title, price, v, extra) => ({ id, title, short_description: "Made fresh to order.", long_description: "Prepared in small batches. Ask the seller about allergens before ordering.", category: v.service_line_slug === "food" ? "Meals" : "Groceries", service_line_slug: v.service_line_slug, image_url: null, gallery: [], list_price: price, sale_price: null, fixed_amount: price, fixed_currency: "RUB", default_input_currency: "RUB", pricing_type: "fixed", fulfillment_mode: "delivery", fulfillment_type: "delivery", vendor_id: v.id, stock_quantity: 20, sold_out: false, is_featured: false, updated_at: iso(-DAY), vendor: vendorRef(v), ...extra })
const sizes = [{ id: "size", name: "Size", required: true, max: 1, choices: [{ id: "reg", name: "Regular", priceDelta: 0, available: true }, { id: "lg", name: "Large", priceDelta: 150, available: true }] }, { id: "extra", name: "Extras", required: false, max: 2, choices: [{ id: "pl", name: "Fried plantain", priceDelta: 120, available: true }, { id: "egg", name: "Boiled egg", priceDelta: 60, available: false }] }]
const products = [
  product("p1", "Jollof rice", 450, vendors[0], { list_price: 500, sale_price: 450, is_featured: true, main_category: "mains", options: sizes }),
  product("p2", "Egusi soup with pounded yam", 700, vendors[0], { main_category: "soups" }),
  product("p3", "Chin chin (200 g)", 250, vendors[0], { main_category: "snacks", stock_quantity: 0, sold_out: true }),
  product("p4", "Waakye bowl", 520, vendors[1], { main_category: "mains" }),
  product("p5", "Suya skewers", 380, vendors[2], { main_category: "grill" }),
  product("p6", "Zobo drink 0.5 L", 180, vendors[1], { main_category: "drinks" }),
  product("m1", "Ofada rice 2 kg", 650, vendors[3], { main_category: "staples", is_featured: true }),
  product("m2", "Palm oil 1 L", 480, vendors[3], { main_category: "sauces" }),
  product("m3", "Plantain chips", 190, vendors[3], { main_category: "snacks" }),
  product("m4", "Mobile top-up", null, vendors[4], { main_category: "digital", fulfillment_mode: "digital", pricing_type: "user_input", funded_min: 100, funded_max: 5000, stock_quantity: null }),
]

const expert = (id, slug, name, category, extra) => ({ id, slug, display_name: name, headline: "Immigration and residence permits", bio: "Twelve years helping students and families with visas, registrations and residence permits in Russia.", category: "Legal", main_category: category, image_url: null, pricing_hint: null, from_price: { amount: 3000, currency: "RUB", per: "hour" }, next_available_at: iso(DAY), service_area: "Moscow", meeting_hint: "Online or in person", rating_avg: 4.9, rating_count: 47, languages: ["en", "ru"], time_zone: "Europe/Moscow", credentials: [{ title: "Law degree", issuer: "RUDN University", year: 2013 }], years_experience: 12, is_verified: true, verification_tier: 1, created_at: iso(-300 * DAY), ...extra })
const experts = [
  expert("e1", "amina-yusuf", "Dr. Amina Yusuf", "documents"),
  expert("e2", "kofi-mensah", "Kofi Mensah", "translation", { headline: "Certified English and Russian translator", from_price: { amount: 1200, currency: "RUB", per: null } }),
  expert("e3", "grace-bello", "Grace Bello", "beauty", { headline: "Braids and natural hair", rating_avg: 4.7 }),
]
const service = (id, ex, title, extra) => ({ id, title, short_description: "A focused session with clear next steps.", fulfillment_type: "online", meeting_instructions: "The meeting link is sent after booking.", pricing_type: "hourly", hourly_rate: 3000, hourly_currency: "RUB", fixed_amount: null, fixed_currency: null, package_label: null, default_duration_minutes: 60, expert: { id: ex.id, slug: ex.slug, display_name: ex.display_name, image_url: null, category: ex.category, main_category: ex.main_category, is_verified: true, city: "Moscow" }, ...extra })
const services = [
  service("s1", experts[0], "Residence permit consultation"),
  service("s2", experts[0], "Document check", { pricing_type: "fixed", fixed_amount: 5000, fixed_currency: "RUB", default_duration_minutes: 30 }),
  service("s3", experts[1], "Document translation", { pricing_type: "fixed", fixed_amount: 1200, fixed_currency: "RUB" }),
  service("s4", experts[2], "Box braids", { pricing_type: "fixed", fixed_amount: 3500, fixed_currency: "RUB", fulfillment_type: "in_person" }),
]
const slots = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(now + (1 + Math.floor(i / 3)) * DAY)
  d.setHours(10 + (i % 3) * 3, 0, 0, 0)
  return { id: `sl${i}`, slot_start: d.toISOString(), slot_end: new Date(d.getTime() + HOUR).toISOString(), status: "available" }
})

const cartItem = (id, p, quantity) => ({ id, cart_id: "c1", hub_product_id: p.id, quantity, product: p, unavailable: false, unit_price: p.sale_price ?? p.list_price })
const cart = { id: "c1", user_id: USER_ID, service_line_slug: "food", vendor_id: "v1", vendor: vendors[0], status: "active", items: [cartItem("ci1", products[0], 2), cartItem("ci2", products[1], 1)] }
const martCart = { id: "c2", user_id: USER_ID, service_line_slug: "mart", vendor_id: "v4", vendor: vendors[3], status: "active", items: [{ ...cartItem("ci3", products[6], 1), cart_id: "c2" }] }

const methods = [
  { id: "pm-online", rail: "yookassa", name: "Card or SBP", currency: "RUB", instructions: {} },
  { id: "pm-bank", rail: "manual", name: "Sberbank transfer", currency: "RUB", instructions: { bank_name: "Sberbank", account_name: "Ciuna LLC", account_number: "4000 1234 5678 9010" } },
]
function quote(input = {}) {
  // Mart checkout: the Mart cart or a Mart product.
  if (input.source?.cartId === "c2" || String(input.source?.hubProductId || "").startsWith("m")) {
    const food = quote({ ...input, source: { kind: "cart", cartId: "c1" } })
    return { ...food, source: input.source, line: "mart", title: "Baraka Mart", vendorSlug: "baraka-mart", lines: [{ id: "q1", productId: "m1", title: "Ofada rice 2 kg", quantity: 1, unitPrice: 650, feePercent: 0, fields: [] }], totals: { ...food.totals, subtotal: 650, convertedSubtotal: 650, total: 800 } }
  }
  const kind = input.source?.kind || "cart"
  const isExpert = kind === "expert"
  const lines = isExpert
    ? [{ id: "q1", title: "Residence permit consultation", quantity: 1, unitPrice: 3000, feePercent: 0, fields: [] }]
    : [{ id: "q1", productId: "p1", title: "Jollof rice", quantity: 2, unitPrice: 450, feePercent: 0, fields: [] }, { id: "q2", productId: "p2", title: "Egusi soup with pounded yam", quantity: 1, unitPrice: 700, feePercent: 0, fields: [] }]
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0)
  const fee = isExpert ? 0 : 150
  return { id: "quote1", expiresAt: iso(15 * MIN), source: input.source || { kind: "cart", cartId: "c1" }, line: isExpert ? "experts" : "food", title: isExpert ? "Residence permit consultation" : "Mama T's Kitchen", lines, totals: { productCurrency: "RUB", payCurrency: "RUB", subtotal, marketplaceFee: 0, deliveryFee: fee, exchangeRate: 1, convertedSubtotal: subtotal, corridorFee: 0, total: subtotal + fee }, modes: isExpert ? ["online_appointment"] : ["delivery", "pickup"], fulfillmentMode: isExpert ? "online_appointment" : "delivery", zones: isExpert ? [] : [{ id: "z1", city: "Moscow", district: "Center", fee: 150, currency: "RUB", etaMinutes: 45 }], deliveryZoneId: isExpert ? undefined : "z1", requirePhone: true, methods, payCurrencies: ["RUB"], instructions: "", vendorSlug: "mama-ts-kitchen", pickupPoints: isExpert ? [] : vendors[0].pickup_points, checkoutReady: true, fulfillmentMinutes: 45, slotStart: isExpert ? slots[0].slot_start : undefined, slotEnd: isExpert ? slots[0].slot_end : undefined, timezone: "Europe/Moscow" }
}

function order({ id, tx, publicId, lineSlug, fulfilled, mode = "delivery", title, lines, total, extra }) {
  return { id, transaction_id: tx, public_id: publicId, line: lineSlug, payment_state: "paid", fulfillment_state: fulfilled, fulfillment_mode: mode, payment_deadline: iso(-HOUR), snapshot: { ...quote({ source: { kind: lineSlug === "experts" ? "expert" : "cart" } }), title, lines, totals: { ...quote().totals, subtotal: total - 150, total }, fulfillmentMode: mode, contactName: "Amara Okafor", contactPhone: "+79161234567", contactEmail: profile.email, deliveryAddressLine: mode === "delivery" ? "Tverskaya ul. 18, apt 42, Moscow" : undefined, note: "No pepper please" }, owner_team: "ops", created_at: iso(-2 * HOUR), attempts: [], events: [{ id: "ev1", kind: "paid", created_at: iso(-110 * MIN), message: "Payment received." }, { id: "ev2", kind: "accepted", created_at: iso(-100 * MIN), message: "The store accepted the order." }], canCancel: false, paymentMethodName: "Card or SBP", nextAction: "track", ...extra }
}
const orders = [
  order({ id: "o1", tx: "CIU-FOOD1001", publicId: "CIU-1001", lineSlug: "food", fulfilled: "in_progress", title: "Mama T's Kitchen", lines: [{ id: "a", productId: "p1", title: "Jollof rice", quantity: 2, unitPrice: 450, feePercent: 0, fields: [] }, { id: "b", productId: "p2", title: "Egusi soup with pounded yam", quantity: 1, unitPrice: 700, feePercent: 0, fields: [] }], total: 1750 }),
  order({ id: "o2", tx: "CIU-MART1002", publicId: "CIU-1002", lineSlug: "mart", fulfilled: "fulfilled", title: "Baraka Mart", lines: [{ id: "a", productId: "m1", title: "Ofada rice 2 kg", quantity: 1, unitPrice: 650, feePercent: 0, fields: [] }], total: 800, extra: { nextAction: "none" } }),
  order({ id: "o3", tx: "CIU-BOOK1003", publicId: "CIU-1003", lineSlug: "experts", fulfilled: "accepted", mode: "online_appointment", title: "Residence permit consultation", lines: [{ id: "a", title: "Residence permit consultation", quantity: 1, unitPrice: 3000, feePercent: 0, fields: [] }], total: 3000, extra: { created_at: iso(-DAY) } }),
]
const marketTx = (o, ago, status) => ({ id: o.transaction_id, transaction_id: o.transaction_id, user_id: USER_ID, type: "hub", transaction_source: "hub", status, created_at: iso(-ago), updated_at: iso(-ago), total_amount: o.snapshot.totals.total, send_amount: o.snapshot.totals.total, send_currency: "RUB", receive_amount: o.snapshot.totals.total, receive_currency: "RUB", payment_provider: "yookassa", hub_snapshot: { productTitle: o.snapshot.title, vendorName: o.snapshot.title, items: o.snapshot.lines.map((l) => ({ productId: l.productId, title: l.title, quantity: l.quantity })) }, marketplace_order: { id: o.id, line: o.line, payment_state: o.payment_state, fulfillment_state: o.fulfillment_state, fulfillment_mode: o.fulfillment_mode, booking_start: o.line === "experts" ? slots[0].slot_start : null, booking_zone: "Europe/Moscow" } })
const transfer = (id, ago, status, extra) => ({ id, transaction_id: id, user_id: USER_ID, type: "send", status, created_at: iso(-ago), updated_at: iso(-ago), send_amount: 15000, send_currency: "RUB", receive_amount: 250500, receive_currency: "NGN", total_amount: 15000, fee_amount: 0, fee_type: "free", exchange_rate: 16.7, payment_provider: "bitbanker", recipient_id: "r1", recipient: { full_name: "Chidi Okafor", account_number: "0123456789", bank_name: "GTBank" }, events: [{ status: "pending", created_at: iso(-ago) }], ...extra })
const transactions = [
  transfer("CIU-SEND2001", 10 * MIN, "pending", { payment_expires_at: iso(45 * MIN) }),
  marketTx(orders[0], 2 * HOUR, "processing"),
  marketTx(orders[2], DAY, "processing"),
  marketTx(orders[1], 3 * DAY, "completed"),
  transfer("CIU-SEND2002", 6 * DAY, "completed", { completed_at: iso(-6 * DAY + HOUR), send_amount: 8000, receive_amount: 133600, total_amount: 8000 }),
]

const recipients = [
  { id: "r1", full_name: "Chidi Okafor", account_number: "0123456789", bank_name: "GTBank", currency: "NGN" },
  { id: "r2", full_name: "Ngozi Eze", account_number: "2233445566", bank_name: "Access Bank", currency: "NGN" },
  { id: "r3", full_name: "Kwame Asante", account_number: "0244123456", bank_name: "MTN MoMo", currency: "GHS" },
]
const currencies = [["RUB", "Russian ruble", "₽"], ["NGN", "Nigerian naira", "₦"], ["GHS", "Ghanaian cedi", "GH₵"], ["KES", "Kenyan shilling", "KSh"], ["USD", "US dollar", "$"]].map(([code, name, symbol], i) => ({ id: `cur${i}`, code, name, symbol, can_send: code === "RUB" || code === "USD", can_receive: code !== "RUB", status: "active" }))
const rates = [["RUB", "NGN", 16.7], ["RUB", "GHS", 0.13], ["RUB", "KES", 1.42], ["RUB", "USD", 0.011], ["USD", "NGN", 1540]].map(([from_currency, to_currency, rate], i) => ({ id: `fx${i}`, from_currency, to_currency, rate, fee_type: "free", fee_amount: 0, status: "active", min_amount: 500, max_amount: 300000, updated_at: iso(-HOUR) }))

const supportRows = [
  { id: "11111111-1111-4111-8111-111111111111", public_id: "SUP-2041", topic: "transfer", subject: "My transfer has not arrived", status: "awaiting_customer", customer_unread: 1, last_message_at: iso(-40 * MIN), last_message_preview: "Could you confirm the recipient's bank?" },
  { id: "22222222-2222-4222-8222-222222222222", public_id: "SUP-2017", topic: "order", subject: "Missing item in my order", status: "resolved", customer_unread: 0, last_message_at: iso(-3 * DAY), last_message_preview: "Marked as resolved" },
]
const threads = [
  { orderId: "o1", publicId: "CIU-1001", line: "food", sellerName: "Mama T's Kitchen", lastMessage: "Your food is on the way.", lastFrom: "merchant", lastAt: iso(-10 * MIN), unread: 1, closed: false },
  { orderId: "o3", publicId: "CIU-1003", line: "experts", sellerName: "Dr. Amina Yusuf", lastMessage: "Thank you, see you tomorrow.", lastFrom: "customer", lastAt: iso(-DAY), unread: 0, closed: false },
]
const notifications = [
  { id: 1, title: "Your order is on the way", body: "Mama T's Kitchen sent out CIU-1001.", data: {}, created_at: iso(-15 * MIN), read_at: null },
  { id: 2, title: "Booking confirmed", body: "Dr. Amina Yusuf accepted your booking.", data: {}, created_at: iso(-DAY), read_at: iso(-20 * HOUR) },
]
const reviews = { summary: { avg: 4.8, count: 3, distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 2 } }, reviews: [
  { id: "rv1", rating: 5, body: "Arrived hot and on time.", language: "en", created_at: iso(-2 * DAY), customer_first_name: "Ivan", reply: "Thank you!", reply_at: iso(-DAY) },
  { id: "rv2", rating: 4, body: "Tasty, a little late.", language: "en", created_at: iso(-9 * DAY), customer_first_name: "Wei", reply: null, reply_at: null },
  { id: "rv3", rating: 5, body: "Just like home.", language: "en", created_at: iso(-20 * DAY), customer_first_name: "Fatima", reply: null, reply_at: null },
] }
const addresses = [
  { id: "a1", label: "Home", recipientName: "Amara Okafor", addressLine: "Tverskaya ul. 18, apt 42", phone: "+79161234567", city: "Moscow", district: "Center", note: "Call from the gate.", isDefault: true },
  { id: "a2", label: "University", recipientName: "Amara Okafor", addressLine: "Miklukho-Maklaya ul. 6", phone: "+79161234567", city: "Moscow", district: "Yugo-Zapad", note: null, isDefault: false },
]
const reset = iso(12 * DAY)
const limits = { current: { level: 1, currency: "RUB", monthly_amount: 50000, min_per_transfer: 500, max_per_transfer: 20000, used: 23000, remaining: 27000, resetsAt: reset, daily: { amount: 20000, used: 15000, remaining: 5000, resetsAt: iso(8 * HOUR) } } }
const referrals = { slug: "AMARA24", shareUrl: "https://example.test/i/AMARA24", program: { program_active: true, mode: "percent", percent_of_send: 0.5, percent_reward_duration_months: 6, policy_currency: "RUB", reward_amount: 500, threshold_send_amount: 10000 }, balances: { availableDisplay: "₽1,250", lifetimeDisplay: "₽3,400", availableAmountBase: 1250 }, referrals: [{ id: "ref1", name: "Chidi E.", displayName: "Chidi E.", status: "qualified", createdAt: iso(-30 * DAY), created_at: iso(-30 * DAY), earnedDisplay: "₽750" }, { id: "ref2", name: "Ngozi A.", displayName: "Ngozi A.", status: "pending", createdAt: iso(-3 * DAY), created_at: iso(-3 * DAY), earnedDisplay: "₽0" }] }
const receipt = { kind: "order", number: "CIU-1002", issuedAt: iso(-3 * DAY), status: "paid", customer: { name: "Amara Okafor" }, counterparty: { role: "store", name: "Baraka Mart", account: null }, payMethod: "online", lines: [{ title: "Ofada rice 2 kg", quantity: 1, unitPrice: 650, amount: 650 }], amounts: { currency: "RUB", items: 650, fee: 0, delivery: 150, conversion: 0, total: 800, refunded: null }, transfer: null, session: null, address: "Tverskaya ul. 18, apt 42, Moscow" }

/** Supabase REST tables. Anything not listed answers as empty. */
const tables = {
  users: [profile],
  exchange_rates: rates,
  currencies,
  recipients,
}

/** Returns { status, body } for an API or Supabase request, or null when there is no fixture (the script reports it). */
export function respond(method, url, postData) {
  const u = new URL(url)
  const p = u.pathname
  const q = u.searchParams
  let body = {}
  try { body = postData ? JSON.parse(postData) : {} } catch { body = {} }
  const ok = (b, status = 200) => ({ status, body: b })
  let m

  if (p.startsWith("/auth/v1/")) {
    if (p.endsWith("/user")) return ok(authUser)
    if (p.endsWith("/logout")) return ok({})
    return ok(session)
  }
  if (p.startsWith("/rest/v1/")) {
    if (p.startsWith("/rest/v1/rpc/")) return ok([])
    const rows = method === "GET" ? tables[p.slice("/rest/v1/".length)] || [] : []
    return ok(rows)
  }
  if (p.startsWith("/storage/v1/")) return ok({})

  if (p === "/api/platform/public-flags") return ok({ yookassaEnabled: true, maintenanceMode: false })
  if (p === "/api/platform/cities") return ok({ cities: [] })
  if (p === "/api/platform/categories") return ok({ categories: [] })
  if (p === "/api/client-errors") return ok({ ok: true })
  if (p === "/api/hub/service-lines") return ok({ serviceLines, comingSoon: soonLines.map((x) => x.slug), comingSoonLines: soonLines })
  if (p === "/api/hub/home-slides") return ok({ slides: [] })
  if (p === "/api/hub/popular") return ok({ terms: ["jollof", "palm oil", "translation", "braids"] })
  if (p === "/api/hub/products") return ok({ products: products.filter((x) => x.service_line_slug === q.get("service_line")) })
  if ((m = p.match(/^\/api\/hub\/products\/([^/]+)$/))) return ok({ product: products.find((x) => x.id === m[1]) || products[0] })
  if (p === "/api/hub/vendors") return ok({ vendors: vendors.filter((x) => x.service_line_slug === q.get("service_line")) })
  if ((m = p.match(/^\/api\/hub\/vendors\/([^/]+)(\/products|\/reviews|\/pickup-slots)?$/))) {
    const v = vendors.find((x) => x.slug === m[1]) || vendors[0]
    if (m[2] === "/products") return ok({ products: products.filter((x) => x.vendor_id === v.id) })
    if (m[2] === "/reviews") return ok(reviews)
    if (m[2] === "/pickup-slots") return ok({ timeZone: "Europe/Moscow", slots: slots.slice(0, 6).map((s) => ({ start: s.slot_start, end: s.slot_end, available: true })) })
    return ok({ vendor: v })
  }
  if (p === "/api/hub/search") {
    const term = (q.get("q") || "").toLowerCase()
    return ok({ products: products.filter((x) => x.title.toLowerCase().includes(term.slice(0, 3))), vendors: vendors.slice(0, 2), experts: experts.slice(0, 1) })
  }
  if (p === "/api/hub/cart") {
    const c = q.get("serviceLineSlug") === "mart" || q.get("vendorId") === "v4" ? martCart : q.get("vendorId") && q.get("vendorId") !== "v1" ? null : cart
    return ok({ cart: c })
  }
  if (p.startsWith("/api/hub/cart/")) return ok({ cart })
  if (p === "/api/hub/favorites") return ok({ keys: ["vendor:v1", "product:p1", "expert:e1"], vendors: [vendors[0], vendors[3]], experts: [experts[0]], products: [products[0], products[6]] })
  if (p === "/api/hub/checkout/preview") return ok({ quote: quote(body) })
  if ((m = p.match(/^\/api\/hub\/orders\/([^/]+)(\/review|\/dispute|\/messages|\/messages\/read)?$/))) {
    const key = decodeURIComponent(m[1]).toUpperCase()
    const o = orders.find((x) => x.id.toUpperCase() === key || x.transaction_id === key)
    if (m[2] === "/review") return ok({ review: null, canReview: o?.fulfillment_state === "fulfilled", canEdit: false, reason: null })
    if (m[2] === "/dispute") return ok({ available: true, canDispute: o?.fulfillment_state === "fulfilled", deadline: iso(2 * DAY), dispute: null })
    if (m[2] === "/messages") return ok({ closed: false, available: true, messages: [{ id: 1, senderKind: "customer", body: "Can you make it less spicy please?", language: "en", createdAt: iso(-HOUR), readAt: iso(-50 * MIN) }, { id: 2, senderKind: "merchant", body: "Of course, no problem.", language: "en", createdAt: iso(-45 * MIN), readAt: iso(-40 * MIN) }, { id: 3, senderKind: "merchant", body: "Your food is on the way.", language: "en", createdAt: iso(-10 * MIN), readAt: null }] })
    if (m[2]) return ok({ ok: true })
    return ok({ order: o || null })
  }
  if (p === "/api/hub/messages/threads") return ok({ threads })
  if (p === "/api/hub/messages/unread") return ok({ count: 1, orders: [{ orderId: "o1", unread: 1 }] })
  if (p === "/api/expert/profiles") return ok({ profiles: experts })
  if (p === "/api/expert/catalog-services") return ok({ services })
  if ((m = p.match(/^\/api\/expert\/profiles\/([^/]+)(\/availability|\/reviews)?$/))) {
    const e = experts.find((x) => x.slug === m[1] || x.id === m[1]) || experts[0]
    if (m[2] === "/reviews") return ok(reviews)
    if (m[2] === "/availability") return ok({ nextAvailableAt: iso(DAY), alerting: false })
    return ok({ profile: e, services: services.filter((s) => s.expert.id === e.id) })
  }
  if ((m = p.match(/^\/api\/expert\/services\/([^/]+)\/slots$/))) {
    const s = services.find((x) => x.id === m[1]) || services[0]
    return ok({ expert_time_zone: "Europe/Moscow", slots, service: s })
  }
  if (p === "/api/transactions") return ok({ transactions })
  if ((m = p.match(/^\/api\/transactions\/([^/]+)\/status$/))) return ok({ transaction: transactions.find((t) => t.transaction_id === decodeURIComponent(m[1])) || transactions[0] })
  if (p === "/api/user/completed-volume") return ok({ volume: 23000, baseCurrency: "RUB" })
  if (p === "/api/currencies") return ok({ currencies })
  if (p === "/api/payment-methods/send") return ok({ methods: [{ id: "sbp", currency: q.get("currency") || "RUB", provider: "bitbanker", isDefault: true }] })
  if (p === "/api/send/quotes/preview") return ok({ quote: null })
  if (/^\/api\/send\/transfers\/[^/]+\/payment-status$/.test(p)) return ok({ status: "pending", gatewayStatus: "pending" })
  if (p === "/api/recipients") return ok({ recipients })
  if (p === "/api/limits") return ok(limits)
  if (p === "/api/referrals/me") return ok(referrals)
  if (p === "/api/auth/login") return ok({ success: true, user: { id: USER_ID, email: profile.email } })
  if (p === "/api/bitbanker/eligibility") return ok({ status: "verified", isVerifiedForSbp: true, clientId: "capture" })
  if (p === "/api/bitbanker/kyc/session") return ok({ session: null, eligibility: { status: "verified", isVerifiedForSbp: true, clientId: "capture" } })
  if (p === "/api/kyc/submissions") return ok({ submissions: [] })
  if (p === "/api/push/preferences") return ok({ transfers: true, orders: true, messages: true, support: true, announcements: true, quiet: { enabled: false, start: 22, end: 7 } })
  if (p === "/api/push/register") return ok({ ok: true })
  if (p === "/api/account/sessions") return method === "POST" ? ok({ ok: true }) : ok({ enabled: true, sessions: [
    { id: "ses1", device: "iPhone 17", kind: "phone", country: "RU", place: "Moscow, Russia", current: true, lastSeenAt: iso() },
    { id: "ses2", device: "Pixel 9", kind: "phone", country: "RU", place: "Kazan, Russia", current: false, lastSeenAt: iso(-3 * HOUR) },
    { id: "ses3", device: "Chrome · macOS", kind: "computer", country: "LT", place: "Vilnius, Lithuania", current: false, lastSeenAt: iso(-30 * HOUR) },
    { id: "ses4", device: "Safari · iPhone", kind: "phone", country: null, place: null, current: false, lastSeenAt: iso(-9 * DAY) },
  ] })
  if (p.startsWith("/api/account/sessions/")) return ok({ ok: true })
  if (p === "/api/auth/sign-out-others") return ok({ ok: true })
  if (p === "/api/account/delete") return ok({ blockers: { orders: 1, transfers: 0, refunds: 0 }, waitDays: 30 })
  if (p === "/api/account/email") return ok({ email: profile.email, pending: null })
  if (p === "/api/account/addresses") return ok({ addresses, max: 20 })
  if (p === "/api/notifications") return ok({ notifications, unread: 1 })
  if (p === "/api/notifications/read") return ok({ ok: true })
  if (p === "/api/support/unread") return ok({ count: 1 })
  if (p === "/api/support/attachments") return ok({ enabled: true })
  if (p === "/api/support/requests") return ok({ requests: supportRows })
  if ((m = p.match(/^\/api\/support\/requests\/([^/]+)(\/[a-z]+)?$/))) {
    const r = supportRows.find((x) => x.id === m[1]) || supportRows[0]
    if (m[2]) return ok({ ok: true })
    return ok({ request: r, messages: [{ id: 1, sender_kind: "customer", body: "I sent money yesterday and it has not arrived.", created_at: iso(-2 * HOUR), attachments: [] }, { id: 2, sender_kind: "agent", body: "Thanks for writing. Could you confirm the recipient's bank?", created_at: iso(-40 * MIN), attachments: [] }] })
  }
  if (p.startsWith("/api/receipts/")) return ok({ receipt })
  return null
}

/** Route parameters used to open the pages that need one. A new parameter name that is not here is reported as a gap. */
export const PARAMS = {
  "hub/[slug]": ["food", "mart"],
  vendor: { food: "mama-ts-kitchen", mart: "baraka-mart" },
  productId: { food: "p1", mart: "m1" },
  category: { food: "soups", mart: "staples", experts: "documents" },
  expertSlug: "amina-yusuf",
  serviceId: "s1",
  orderId: "CIU-FOOD1001",
  supportId: "11111111-1111-4111-8111-111111111111",
  transactionId: "CIU-SEND2001",
  receipt: { kind: "order", id: "o2" },
}

/** Extra states of a page, beyond one screen per route. */
export const EXTRA_STATES = [
  { route: "/orders/CIU-MART1002", id: "order-completed", title: "Order, completed (Mart)", group: "Orders and receipts" },
  { route: "/orders/CIU-BOOK1003", id: "order-booking", title: "Order, expert booking", group: "Orders and receipts" },
  { route: "/orders/CIU-SEND2002", id: "order-transfer", title: "Transfer, completed", group: "Orders and receipts" },
  { route: "/orders/CIU-SEND2001", id: "order-transfer-pending", title: "Transfer, waiting for payment", group: "Orders and receipts" },
  { route: "/search", id: "search-results", title: "Search results", group: "Other", type: "jollof" },
  { route: "/(activities)", path: "/activities", id: "activities-sheet", title: "Activity, record open", group: "Tabs", click: "Mama T's Kitchen" },
]
