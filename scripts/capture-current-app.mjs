#!/usr/bin/env node
// D0: captures the running Expo web app (current product) into design-system/reference/current-app/shots/.
// Demo data only: Supabase and hub API calls are answered by this script, so no real account or order is used.
// Needs the Expo web dev server (`npm run web -w mobile`, port 8082) and Playwright chromium.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "@playwright/test"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const out = path.join(root, "design-system/reference/current-app/shots")
const BASE = process.env.APP_URL || "http://localhost:8082"
const REF = "seeqjiebmrnolcyydewj"
fs.mkdirSync(out, { recursive: true })

const now = new Date().toISOString()
const vendorBase = { id: "v1", name: "Mama T's Kitchen", slug: "mama-ts-kitchen", photo_url: null, service_line_slug: "food", is_verified: true, location: "Moscow, Tverskaya", pickup_location: "Tverskaya 12, counter by the entrance", pickup_hours: "Mon–Sat 10:00–20:00", hours_configured: true, is_open: !process.env.CAPTURE_CLOSED, closes_at: process.env.CAPTURE_CLOSED ? null : "21:00", opens_at: process.env.CAPTURE_CLOSED ? { day: "mon", time: "09:00" } : null, min_order_amount: 1500, min_order_currency: "RUB", verification_tier: 2, fulfillment_notes: "Call ahead for orders over 5 kg.", communities: ["nigerian"] }
// CAPTURE_VENDOR_VARIANT=sparse: very long name, no location, no hours, not verified (header consistency check)
const vendor = process.env.CAPTURE_VENDOR_VARIANT === "sparse"
  ? { ...vendorBase, name: "Mama Tunde's Traditional Home Kitchen and Catering Services of Moscow", location: "", hours_configured: false, is_open: true, closes_at: null, opens_at: null, is_verified: false, verification_tier: 0 }
  : vendorBase
const base = (id, title, sub, price, sale, cat, extra = {}) => ({
  id, title, short_description: sub, image_url: null, list_price: price, sale_price: sale, fixed_amount: sale ?? price,
  fixed_currency: "RUB", default_input_currency: "RUB", service_line_slug: "food", category: cat, vendor_id: "v1", vendor,
  status: "live", sold_out: false, stock_quantity: null, fulfillment_type: "in_person", fulfillment_mode: "delivery",
  pricing_type: "fixed", is_featured: false, updated_at: now, created_at: now, sla_text: "Ready in 30 min", ...extra,
})
const products = [
  base("p1", "Jollof rice with chicken", "Home cooking, made fresh daily", 500, 450, "Meals", { main_category: "mains" }),
  base("p2", "Egusi soup with pounded yam", "Slow-cooked with spinach", 700, null, "Meals", { main_category: "soups" }),
  base("p3", "Chin chin (200 g)", "Crunchy snack, packed", 250, null, "Snacks", { main_category: "snacks" }),
  base("p4", "Zobo drink, 1 L", "Hibiscus, chilled", 180, 160, "Drinks", { sold_out: true, main_category: "drinks" }),
]
const profile = { id: "demo-user", email: "amara@example.com", first_name: "Amara", last_name: "Okafor", status: "active", preferred_language: "en", base_currency: "RUB", kyc_status: "approved", avatar_url: null }
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url")
const exp = Math.floor(Date.now() / 1000) + 86400
const session = { access_token: [b64({ alg: "HS256", typ: "JWT" }), b64({ sub: profile.id, aud: "authenticated", role: "authenticated", exp, email: profile.email }), "sig"].join("."), refresh_token: "demo", expires_at: exp, expires_in: 86400, token_type: "bearer", user: { id: profile.id, email: profile.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: { first_name: "Amara", last_name: "Okafor" }, created_at: now } }

const serviceLines = () => {
  const row = (i, slug, title, short, grid_kind, route_path = null) => ({ id: `sl-${slug}`, slug, title, short_description: short, sort_order: i, is_enabled: true, icon_url: null, icon_key: null, grid_kind, route_path, href: null, created_at: now, updated_at: now })
  return [
    row(1, "food", "Food", "Meals from home kitchens", "hub_category"),
    row(2, "mart", "Mart", "Groceries and spices", "hub_category"),
    row(3, "send", "Send", "Money to family abroad", "app_link", "/send"),
    row(4, "experts", "Experts", "Lawyers, tutors, translators", "hub_category"),
  ]
}
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) })
let kycStarted = false
let filledCart = false
async function mock(page) {
  await page.route(/supabase\.co/, async (route) => {
    const req = route.request()
    if (req.resourceType() === "image") return route.continue()
    const u = req.url()
    if (u.includes("/auth/v1/user")) return json(route, session.user)
    if (u.includes("/rest/v1/users")) {
      const accept = route.request().headers()["accept"] || ""
      return json(route, accept.includes("object") ? profile : [profile])
    }
    if (u.includes("/rest/v1/exchange_rates")) return json(route, [{ from_currency: "RUB", to_currency: "NGN", rate: 16.8, fee_type: "percentage", fee_amount: 1, status: "active" }, { from_currency: "RUB", to_currency: "USD", rate: 0.011, fee_type: "percentage", fee_amount: 1, status: "active" }])
    return json(route, [])
  })
  await page.route(/localhost:3002|api\.ciuna\.com/, async (route) => {
    const u = new URL(route.request().url())
    const p = u.pathname
    const q = u.searchParams
    if (p === "/api/hub/products") return json(route, { products })
    if (p === "/api/hub/service-lines") return json(route, { serviceLines: serviceLines() })
    if (p === "/api/hub/vendors") return json(route, { vendors: [vendor] })
    if (p === `/api/hub/vendors/${vendor.slug}`) return json(route, { vendor })
    if (p === `/api/hub/vendors/${vendor.slug}/products`) return json(route, { products })
    const m = p.match(/^\/api\/hub\/products\/(.+)$/)
    if (m) { const pr = products.find((x) => x.id === m[1]); return pr ? json(route, { product: pr }) : json(route, { error: "Not found" }, 404) }
    if (p === "/api/hub/checkout/preview") {
      // CAPTURE_CONVERTED=1: the cart was already turned into an order (the API answers 409 CART_CONVERTED).
      if (process.env.CAPTURE_CONVERTED) return json(route, { error: "CART_CONVERTED", errorCode: "CART_CONVERTED" }, 409)
      const future = new Date(Date.now() + 15 * 60000).toISOString()
      // CAPTURE_FULFIL=pickup|request: the store offers pickup points and delivery requests, so the checkout shows the new steps.
      let fx = {}
      if (process.env.CAPTURE_FULFIL) {
        const body = route.request().postDataJSON?.() || {}
        const mode = body.fulfillmentMode || (process.env.CAPTURE_FULFIL === "request" ? "delivery_request" : "pickup")
        const pickupPoints = [{ id: "pp1", name: "Tverskaya 12", address: "Tverskaya 12, counter by the entrance", hoursText: "Mon–Sat 10:00–20:00", slotsRequired: true, timeZone: "Europe/Moscow" }, { id: "pp2", name: "Arbat kiosk", address: "Arbat 24", hoursText: "Daily 09:00–18:00", slotsRequired: false, timeZone: "Europe/Moscow" }]
        const point = pickupPoints.find((x) => x.id === (body.pickupPointId || "pp1"))
        fx = { modes: ["pickup", "delivery_request"], fulfillmentMode: mode, vendorSlug: vendor.slug, pickupPoints, ...(mode === "pickup" ? { pickupPointId: point.id, pickupPointName: point.name, pickupTimeZone: point.timeZone, pickupLocation: point.address, pickupHours: point.hoursText, ...(body.pickupSlotStart ? { pickupSlotStart: body.pickupSlotStart, pickupSlotEnd: new Date(Date.parse(body.pickupSlotStart) + 1800000).toISOString() } : {}) } : { requirePhone: true }), checkoutReady: mode !== "pickup" || !point.slotsRequired || !!body.pickupSlotStart }
      }
      return json(route, { quote: { id: "q1", expiresAt: future, source: { kind: "cart", cartId: "c1" }, line: "food", title: "Mama T's Kitchen", lines: [{ id: "ci1", productId: "p1", quantity: 2, title: "Jollof rice with chicken", unitPrice: 450, feePercent: 0, fields: [] }, { id: "ci2", productId: "p3", quantity: 1, title: "Chin chin (200 g)", unitPrice: 250, feePercent: 0, fields: [] }], totals: { productCurrency: "RUB", payCurrency: "RUB", subtotal: 1150, marketplaceFee: 0, deliveryFee: 0, exchangeRate: 1, convertedSubtotal: 1150, corridorFee: 0, total: 1150 }, modes: ["delivery"], fulfillmentMode: "delivery", zones: [], requirePhone: false, methods: [], payCurrencies: ["RUB"], instructions: "", checkoutReady: !process.env.CAPTURE_CLOSED, ...(process.env.CAPTURE_CLOSED ? { storeClosed: { opensAt: { day: "mon", time: "09:00" } } } : {}), snapshot: null, ...fx } })
    }
    if (p === `/api/hub/vendors/${vendor.slug}/pickup-slots`) {
      const day = (d, h, m) => { const t = new Date(); t.setUTCDate(t.getUTCDate() + d); t.setUTCHours(h, m, 0, 0); return t }
      const slots = []
      for (const d of [0, 1, 2]) for (const [h, m] of [[7, 0], [7, 30], [8, 0], [9, 0], [14, 0], [14, 30]]) { const st = day(d, h, m); if (st.getTime() > Date.now() + 3600000) slots.push({ start: st.toISOString(), end: new Date(st.getTime() + 1800000).toISOString(), available: !(d === 1 && h === 8), ...(d === 1 && h === 8 ? { reason: "full" } : {}) }) }
      return json(route, { timeZone: "Europe/Moscow", slots })
    }
    if (p === "/api/hub/cart") {
      if (!filledCart) return json(route, { cart: null, items: [] })
      const items = [
        { id: "ci1", cart_id: "c1", hub_product_id: "p1", quantity: 2, product: products[0] },
        { id: "ci2", cart_id: "c1", hub_product_id: "p3", quantity: 1, product: products[2] },
      ]
      return json(route, { cart: { id: "c1", user_id: profile.id, service_line_slug: "food", vendor_id: "v1", vendor, status: "active", items } })
    }
    if (p === "/api/hub/orders/o1/messages") {
      const now = Date.now()
      const messages = [
        { id: 1, senderKind: "customer", body: "Hi, is my order on the way?", language: "en", createdAt: new Date(now - 3600000).toISOString(), readAt: new Date(now - 3500000).toISOString() },
        { id: 2, senderKind: "merchant", body: "Yes, it is being packed. About 20 minutes.", language: "en", createdAt: new Date(now - 1800000).toISOString(), readAt: null },
        { id: 3, senderKind: "customer", body: "Thank you. Please add extra chilli.", language: "en", createdAt: new Date(now - 600000).toISOString(), readAt: new Date(now - 300000).toISOString() },
      ]
      return json(route, { messages, closed: false, available: true })
    }
    if (p === "/api/hub/orders/o1") {
      const totals = { productCurrency: "RUB", payCurrency: "RUB", subtotal: 1150, marketplaceFee: 0, deliveryFee: 0, exchangeRate: 1, convertedSubtotal: 1150, corridorFee: 0, total: 1150 }
      const lines = [{ id: "ci1", productId: "p1", quantity: 2, title: "Jollof rice with chicken", unitPrice: 450, feePercent: 0, fields: [] }, { id: "ci2", productId: "p3", quantity: 1, title: "Chin chin (200 g)", unitPrice: 250, feePercent: 0, fields: [] }]
      const snapshot = { id: "q1", expiresAt: new Date(Date.now() + 900000).toISOString(), source: { kind: "cart", cartId: "c1" }, line: "food", title: "Mama T's Kitchen", lines, totals, modes: ["delivery"], fulfillmentMode: "delivery", zones: [], requirePhone: false, methods: [], payCurrencies: ["RUB"], instructions: "", checkoutReady: true, snapshot: null, contactName: "Amara N.", contactPhone: "+7 900 000 00 00", contactEmail: "amara@example.com", deliveryAddressLine: "Tverskaya 1, apt 12", note: "" }
      const attempts = [{ id: "a1", rail: "yookassa", state: "succeeded", confirmation_mode: "embedded", instructions: {} }]
      // CAPTURE_RESTORED=1: an unpaid order left from an earlier visit (checkout must not jump to its payment screen on its own).
      const unpaid = Boolean(process.env.CAPTURE_RESTORED)
      return json(route, { order: { id: "o1", transaction_id: "t1", public_id: "CU-1042", line: "food", payment_state: unpaid ? "awaiting_payment" : "paid", fulfillment_state: unpaid ? "awaiting_payment" : "in_progress",  fulfillment_mode: "delivery", payment_deadline: new Date(Date.now() + 900000).toISOString(), snapshot, owner_team: "marketplace", created_at: new Date(Date.now() - 7200000).toISOString(), attempts, events: [{ id: 3, kind: "start", created_at: new Date(Date.now() - 3600000).toISOString(), message: "Work started." }, { id: 2, kind: "accept", created_at: new Date(Date.now() - 5400000).toISOString(), message: "Accepted." }, { id: 1, kind: "paid", created_at: new Date(Date.now() - 6600000).toISOString(), message: "Paid." }], chat: { available: true, closed: false, closesAt: null }, canCancel: unpaid, nextAction: unpaid ? "pay" : "track", seller: { name: "Mama T's Kitchen" } } })
    }
    if (p === "/api/expert/profiles/ada-obi") return json(route, { profile: { id: "e1", slug: "ada-obi", display_name: "Ada Obi", headline: "Nutritionist for expats", bio: "I help people abroad eat well on a budget.", category: "Health", image_url: null, service_area: "Moscow and online", rating_avg: 4.8, rating_count: 12, languages: ["en", "ru", "fr"], time_zone: "Africa/Lagos", credentials: [{ title: "MSc Nutrition", issuer: "UCL", year: 2019 }], years_experience: 7, is_verified: true, verification_tier: 2 }, services: [] })
    if (p === "/api/expert/profiles/ada-obi/reviews" || p.startsWith("/api/expert/profiles/ada-obi/reviews")) return json(route, { summary: { avg: 4.8, count: 12, distribution: { "1": 0, "2": 0, "3": 1, "4": 2, "5": 9 } }, reviews: [], hasMore: false })
    if (p === "/api/support/requests") return json(route, { requests: [
      { id: "s1", public_id: "SR-4F2A9C10", topic: "payment", subject: "My payment is stuck", status: "awaiting_customer", customer_unread: 1, last_message_at: new Date(Date.now() - 3600000).toISOString(), last_message_preview: "Can you send the transfer reference?" },
      { id: "s2", public_id: "SR-77B01E3D", topic: "order", subject: "Order arrived without the drinks", status: "open", customer_unread: 0, last_message_at: new Date(Date.now() - 86400000).toISOString(), last_message_preview: "Thanks, we are checking with the store." },
      { id: "s3", public_id: "SR-1D9C8A55", topic: "account", subject: "Change my phone number", status: "resolved", customer_unread: 0, last_message_at: new Date(Date.now() - 5 * 86400000).toISOString(), last_message_preview: "Done. Your number is updated." },
    ] })
    if (p === "/api/support/requests/s1") return json(route, { request: { id: "s1", public_id: "SR-4F2A9C10", subject: "My payment is stuck", status: "awaiting_customer", customer_unread: 0 }, messages: [
      { id: 1, sender_kind: "customer", body: "Hello, I paid for my order but it still says awaiting payment.", created_at: new Date(Date.now() - 7200000).toISOString() },
      { id: 2, sender_kind: "agent", body: "Hi Amara, thanks for writing. Can you send the transfer reference?", created_at: new Date(Date.now() - 3600000).toISOString() },
    ] })
    if (p === "/api/support/unread") return json(route, { count: 1 })
    if (p === "/api/hub/messages/unread") return json(route, { count: 0, orders: [] })
    if (/^\/api\/hub\/orders\/CIU-/i.test(p)) return route.fulfill({ status: 404, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ error: "ORDER_NOT_FOUND" }) })
    const txm = p.match(/^\/api\/transactions\/(CIU-[A-Z0-9]+)\/status$/i)
    if (txm) {
      const st = process.env.CAPTURE_TX_STATUS || "completed"
      return json(route, { transaction: { transaction_id: txm[1].toUpperCase(), status: st, type: "send", created_at: new Date(Date.now() - 3600000).toISOString(), completed_at: st === "completed" ? new Date(Date.now() - 1800000).toISOString() : null, send_amount: 45000, send_currency: "RUB", receive_amount: 756000, receive_currency: "NGN", total_amount: 45450, fee_amount: 450, exchange_rate: 16.8, payment_provider: st === "pending" ? "bitbanker" : "yookassa", payment_expires_at: st === "pending" ? new Date(Date.now() + 582000).toISOString() : null, recipient_id: "r1", recipient: { full_name: "Chidi Okafor", bank_name: "GTBank", account_number: "0123454821" } } })
    }
    if (p === "/api/currencies") return json(route, { currencies: [{ code: "RUB", name: "Russian ruble", symbol: "₽", can_send: true, can_receive: false }, { code: "NGN", name: "Nigerian naira", symbol: "₦", can_send: false, can_receive: true }, { code: "USD", name: "US dollar", symbol: "$", can_send: true, can_receive: true }] })
    if (p === "/api/recipients") return json(route, { recipients: [{ id: "r1", full_name: "Chidi Okafor", account_number: "0123454821", bank_name: "GTBank", currency: "NGN" }, { id: "r2", full_name: "Ngozi Okafor", account_number: "0099879035", bank_name: "Access Bank", currency: "NGN" }] })
    // CAPTURE_KYC=1: an unverified customer, so the verification screen and its sheet can be captured.
    if (p === "/api/bitbanker/eligibility") return json(route, process.env.CAPTURE_KYC ? { status: "not_started", isVerifiedForSbp: false, clientId: "ciuna_demo" } : { status: "unconfigured", isVerifiedForSbp: true })
    if (p === "/api/bitbanker/kyc/session") {
      const session = { sessionId: "s1", kycUrl: "https://ext.kyc.chain-bridge.org/api/kyc/demo", paymentUrl: null, provider: "sumsub", expiresAt: new Date(Date.now() + 3600000).toISOString(), status: "active" }
      if (route.request().method() === "POST") return json(route, { session })
      return json(route, { eligibility: { status: "not_started", isVerifiedForSbp: false, clientId: "ciuna_demo" }, session: kycStarted ? session : null })
    }
    if (p === "/api/payment-methods/send") return json(route, { methods: [{ id: "m1", name: "Bank transfer", provider: "manual", isDefault: true }] })
    if (p === "/api/limits") return json(route, { configured: true, level: 2, inReview: false, levels: [], current: { currency: "RUB", monthly_amount: 600000, min_per_transfer: 1000, max_per_transfer: 300000, used: 500000, remaining: 100000, resetsAt: new Date(Date.now() + 12 * 86400000).toISOString() } })
    if (/^\/api\/send\/transfers\/.+\/payment-status$/i.test(p)) return json(route, { payment: { amount: 45450, link: "https://example.com/pay", qrData: "data:image/svg+xml;base64," + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="white"/><g fill="black"><rect x="10" y="10" width="50" height="50"/><rect x="140" y="10" width="50" height="50"/><rect x="10" y="140" width="50" height="50"/><rect x="80" y="80" width="40" height="40"/><rect x="130" y="130" width="20" height="20"/></g></svg>').toString("base64") } })
    if (p === "/api/push/preferences") return json(route, { orders: true, messages: false, support: true })
    if (p === "/api/account/delete") return json(route, { blockers: { orders: process.env.CAPTURE_DELETE_BLOCKED ? 1 : 0, transfers: 0, refunds: 0 }, pending: null, waitDays: 30 })
    if (p === "/api/expert/profiles") return json(route, { profiles: [
      { id: "e1", slug: "ada-obi", display_name: "Ada Obi", headline: "Nutritionist for expats", category: "Health", image_url: null, rating_avg: 4.8, rating_count: 12, languages: ["en", "ru"], time_zone: "Africa/Lagos", credentials: [], is_verified: true, verification_tier: 2, from_price: { amount: 3000, currency: "RUB", per: "hour" }, next_available_at: new Date(Date.now() + 26 * 3600000).toISOString() },
      { id: "e2", slug: "li-wei", display_name: "Li Wei", headline: "Tax advice for freelancers", category: "Finance", image_url: null, rating_avg: null, rating_count: 0, languages: ["zh", "en"], time_zone: "Asia/Shanghai", credentials: [], is_verified: false, verification_tier: 0, from_price: { quote: true }, next_available_at: null },
    ] })
    if (p === "/api/transactions") return json(route, { transactions: [] })
    if (p === "/api/receipts/order/CU-1042") return json(route, { receipt: { kind: "order", number: "CU-1042", issuedAt: new Date(Date.now() - 7200000).toISOString(), status: "paid", customer: { name: "Amara N." }, counterparty: { role: "store", name: "Mama T's Kitchen", account: null }, payMethod: "online", lines: [{ title: "Jollof rice with chicken", quantity: 2, unitPrice: 450, amount: 900 }, { title: "Chin chin (200 g)", quantity: 1, unitPrice: 250, amount: 250 }], amounts: { currency: "RUB", items: 1150, fee: 0, delivery: 100, conversion: 0, total: 1250, refunded: null }, transfer: null, session: null, address: "Tverskaya 1, apt 12" } })
    if (p === "/api/receipts/transfer/CIU-1042") return json(route, { receipt: { kind: "transfer", number: "CIU-1042", issuedAt: new Date(Date.now() - 86400000).toISOString(), status: "completed", customer: { name: "Amara N." }, counterparty: { role: "recipient", name: "Tunde Bello", account: "···· 6789" }, payMethod: "online", lines: [], amounts: { currency: "USD", items: 100, fee: 3.5, delivery: 0, conversion: 0, total: 103.5, refunded: null }, transfer: { sendAmount: 100, sendCurrency: "USD", receiveAmount: 140000, receiveCurrency: "NGN", rate: 1400 }, session: null, address: null } })
    if (p === "/api/limits") return json(route, { configured: true, level: 2, inReview: true, levels: [
      { level: 1, currency: "RUB", monthly_amount: 50000, min_per_transfer: 1000, max_per_transfer: 50000 },
      { level: 2, currency: "RUB", monthly_amount: 600000, min_per_transfer: 1000, max_per_transfer: 300000 },
      { level: 3, currency: "RUB", monthly_amount: 2000000, min_per_transfer: 1000, max_per_transfer: 600000 },
    ], current: { level: 2, currency: "RUB", monthly_amount: 600000, min_per_transfer: 1000, max_per_transfer: 300000, used: 500000, remaining: 100000, resetsAt: "2026-11-01T00:00:00.000Z" } })
    if (p === "/api/hub/favorites") return process.env.CAPTURE_FAVS ? json(route, { keys: ["vendor:v1", "expert:e1"], vendors: [vendor], experts: [{ id: "e1", slug: "ada-obi", display_name: "Ada Obi", headline: "Nutritionist for expats", category: "Health", image_url: null, rating_avg: 4.8, rating_count: 12, languages: ["en", "ru"], is_verified: true, verification_tier: 2 }], products: [] }) : json(route, { keys: [], vendors: [], experts: [], products: [] })
    if (p.startsWith("/api/referrals")) return json(route, { slug: "amara", balance: 0 })
    return route.continue()
  })
}

const SHOTS = [
  { name: "food-home", path: "/hub/food", wait: 2500, full: false },
  { name: "food-home-full", path: "/hub/food", wait: 2500, full: true },
  { name: "product-page", path: "/hub/food/p/p1", wait: 2500, full: true },
  { name: "store-page", path: "/hub/food/v/mama-ts-kitchen", wait: 2500, full: true },
  { name: "cart-empty", path: "/hub/food/cart", wait: 2000, full: true },
  { name: "cart-filled", path: "/hub/food/cart", wait: 2500, full: true, filled: true },
  { name: "checkout-page", path: "/hub/food/checkout", wait: 3000, full: true, filled: true },
  { name: "verification-needed", path: "/verification/check", wait: 3500, full: true, kyc: true },
  { name: "verification-sheet", path: "/verification/check", wait: 2500, full: false, kyc: true, click: "Start verification", after: 1500, thenClick: "Open verification window", thenAfter: 2500 },
  { name: "checkout-resume", path: "/hub/food/checkout", wait: 3500, full: true, filled: true, restored: true },
  { name: "checkout-ordered", path: "/hub/food/checkout", wait: 3500, full: true, filled: true, converted: true },
  { name: "checkout-stale-saved", path: "/hub/food/checkout", wait: 3500, full: true, filled: true, restored: true, staleSaved: true },
  { name: "checkout-pickup", path: "/hub/food/checkout", wait: 3500, full: true, filled: true, env: "pickup" },
  { name: "checkout-request", path: "/hub/food/checkout", wait: 3500, full: true, filled: true, env: "request" },
  { name: "expert-profile", path: "/experts/ada-obi", wait: 2500, full: true },
  { name: "favourites", path: "/favourites", wait: 2500, full: true },
  { name: "support-requests", path: "/support/requests", wait: 2500, full: true },
  { name: "support-thread", path: "/support/s1", wait: 2500, full: true },
  { name: "support-new", path: "/support/new", wait: 2500, full: true },
  { name: "receipt-order", path: "/receipt/order/CU-1042", wait: 2500, full: true },
  { name: "receipt-transfer", path: "/receipt/transfer/CIU-1042", wait: 2500, full: true },
  { name: "limits", path: "/limits", wait: 2500, full: true },
  { name: "send", path: "/send", wait: 3500, full: true },
  { name: "transfer-detail", path: "/orders/CIU-1042", wait: 3000, full: true },
  { name: "experts-browse", path: "/experts/browse", wait: 2500, full: true },
  { name: "notifications", path: "/notifications", wait: 2500, full: true },
  { name: "delete-account", path: "/delete-account", wait: 2500, full: true },
  { name: "order-chat", path: "/orders/o1/chat", wait: 2500, full: true },
  { name: "order-detail", path: "/orders/o1", wait: 2500, full: true },
  { name: "more", path: "/more", wait: 2000, full: true },
  { name: "home", path: "/hub", wait: 2500, full: true },
]
const only = process.argv.slice(2)
const browser = await chromium.launch()
const [VW, VH] = (process.env.CAPTURE_VIEWPORT || "375x812").split("x").map(Number)
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "en-US" })
const page = await ctx.newPage()
if (process.env.CAPTURE_DEBUG) page.on("console", (m) => { if (m.type() === "error") console.error("console:", m.text().slice(0, 300)) })
if (process.env.CAPTURE_DEBUG) page.on("response", (r) => { if (r.status() >= 400) console.error("http", r.status(), r.url().slice(0, 140)) })
if (process.env.CAPTURE_DEBUG) page.on("pageerror", (e) => console.error("pageerror:", String(e).slice(0, 300)))
await mock(page)
// seed the session before the app boots
await page.addInitScript((s) => { try { localStorage.setItem(`sb-${s.ref}-auth-token`, JSON.stringify(s.session)) } catch {} }, { ref: REF, session })
const failed = []
for (const shot of SHOTS) {
  if (only.length && !only.includes(shot.name)) continue
  filledCart = Boolean(shot.filled)
  if (shot.kyc) process.env.CAPTURE_KYC = "1"; else delete process.env.CAPTURE_KYC
  if (shot.restored) process.env.CAPTURE_RESTORED = "1"; else delete process.env.CAPTURE_RESTORED
  if (shot.converted) process.env.CAPTURE_CONVERTED = "1"; else delete process.env.CAPTURE_CONVERTED
  if (shot.env) process.env.CAPTURE_FULFIL = shot.env; else if (!process.env.CAPTURE_FULFIL_KEEP) delete process.env.CAPTURE_FULFIL
  await page.goto(BASE + shot.path, { waitUntil: "load", timeout: 60000 }).catch((e) => failed.push(`${shot.name}: ${e.message}`))
  await page.waitForTimeout(shot.wait)
  // the checkout remembers an open order per cart in local storage: seed it, then reload so the screen starts from it
  await page.evaluate(([k, on]) => { try { on ? localStorage.setItem(k, JSON.stringify({ orderId: "o1" })) : localStorage.removeItem(k) } catch {} }, ["marketplace:checkout:demo-user:c1", Boolean(shot.restored)]).catch(() => {})
  // staleSaved: storage still remembers an OLDER cart (c0) with an open order, while the live cart is c1. Checkout must start c1 at Details.
  if (shot.staleSaved) await page.evaluate(() => { try { localStorage.removeItem("marketplace:checkout:demo-user:c1"); localStorage.setItem("marketplace:cart:demo-user:food", "c0"); localStorage.setItem("marketplace:checkout:demo-user:c0", JSON.stringify({ orderId: "o1" })) } catch {} }).catch(() => {})
  if (shot.restored && process.env.CAPTURE_DEBUG) console.log("before reload:", await page.evaluate(() => Object.keys(localStorage)))
  if (shot.restored) { await page.reload({ waitUntil: "load" }); await page.waitForTimeout(shot.wait); if (process.env.CAPTURE_DEBUG) console.log("storage keys:", await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("checkout")))) }
  if (shot.click) {
    // popups the tap opens (the verification window) are caught so they do not stay open behind the screenshot
    page.once("popup", (pop) => pop.close().catch(() => {}))
    await page.getByRole("button", { name: shot.click }).first().click().catch((e) => failed.push(`${shot.name}: click failed ${String(e).slice(0, 80)}`))
    await page.waitForTimeout(shot.after || 1500)
    if (shot.thenClick) {
      await page.getByRole("button", { name: shot.thenClick }).first().click().catch((e) => failed.push(`${shot.name}: second click failed ${String(e).slice(0, 80)}`))
      await page.waitForTimeout(shot.thenAfter || 1500)
    }
  }
  const where = new URL(page.url()).pathname
  if (where.startsWith("/auth")) { failed.push(`${shot.name}: redirected to ${where} (no session)`); continue }
  // CAPTURE_OFFLINE=1: tell the page the browser went offline, to see the offline pill.
  if (process.env.CAPTURE_OFFLINE) { await page.evaluate(() => window.dispatchEvent(new Event("offline"))); await page.waitForTimeout(400) }
  const tag = process.env.CAPTURE_VIEWPORT ? `-${VW}x${VH}` : ""
  await page.screenshot({ path: path.join(out, `${shot.name}${tag}.png`), fullPage: shot.full })
  console.log(`captured ${shot.name} (${where})`)
}
await browser.close()
if (failed.length) { console.error(failed.join("\n")); process.exit(1) }
