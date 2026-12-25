/* Design-review demo mode. Loaded only when NEXT_PUBLIC_SELLER_MOCK=1 (never in production env). Fakes a signed-in
   seller and canned API responses so every screen can be reviewed without a backend. Mutations succeed locally. */
(function () {
  var host = (document.documentElement.getAttribute("data-supabase-ref") || "")
  var key = Object.keys(localStorage).find(function (k) { return /^sb-.*-auth-token$/.test(k) }) || ("sb-" + host + "-auth-token")
  var b64 = function (o) { return btoa(JSON.stringify(o)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_") }
  var exp = Math.floor(Date.now() / 1000) + 86400
  var jwt = [b64({ alg: "HS256", typ: "JWT" }), b64({ sub: "u1", aud: "authenticated", role: "authenticated", exp: exp, email: "mama@example.com" }), "sig"].join(".")
  // ?as=store|expert picks the merchant type. A store sells Food unless ?as=mart or ?line=mart (also remembered).
  var search = new URLSearchParams(location.search)
  var as = search.get("as")
  var lineParam = search.get("line")
  var type = as === "mart" || lineParam ? "store" : as || localStorage.getItem("mock.type") || "store"
  var line = as === "mart" ? "mart" : lineParam === "mart" || lineParam === "food" ? lineParam : as === "store" ? "food" : localStorage.getItem("mock.line") || "food"
  var mart = type === "store" && line === "mart"
  var storeLine = mart ? "mart" : "food"
  localStorage.setItem("mock.type", type)
  localStorage.setItem("mock.line", line)
  window.__MOCK_KEY__ = key
  var now = Date.now()
  var ROLES = { owner: ["profile", "catalog", "orders", "availability", "messages", "earnings", "payouts", "team", "documents"], manager: ["profile", "catalog", "orders", "availability", "messages", "earnings", "documents"], staff: ["catalog", "orders", "availability", "messages"], finance: ["orders", "earnings", "payouts"] }
  var roleName = new URLSearchParams(location.search).get("role") || localStorage.getItem("mock.role") || "owner"
  if (!ROLES[roleName]) roleName = "owner"
  localStorage.setItem("mock.role", roleName)
  var merchant = { id: "m1", type: type, slug: "s-demo", display_name: mart ? "Baraka Mart" : type === "store" ? "Mama T's Kitchen" : "Dr. Amina Yusuf, immigration lawyer", status: new URLSearchParams(location.search).get("status") || "live", country: "NG", operating_country: "RU", languages: ["en", "ru"], default_language: "en", default_currency: "RUB", logo_url: null, cover_url: null, description: { en: mart ? "African and Caribbean groceries, delivered across Moscow." : "Nigerian home cooking delivered across Moscow." }, contact_email: "mama@example.com", contact_phone: "+79991234567", website: null, role: roleName, permissions: ROLES[roleName], rejection_reason: null, kyb_tier: 1, service_cities: type === "store" ? ["Moscow"] : [], headline: type === "store" ? undefined : "Immigration lawyer, 12 years", service_line: type === "store" ? storeLine : null }
  function order(i, status, min, mode, dueMin) {
    var live = status === "new" || status === "accepted" || status === "preparing"
    var due = dueMin !== undefined ? dueMin : (status === "new" ? 8 : 30)
    var booking = mode === "online_appointment" || mode === "in_person_appointment"
    return { id: "o" + i, publicId: "CIU-100" + i, line: booking ? "experts" : storeLine, status: status, paymentState: "paid", fulfillmentMode: mode || "delivery", createdAt: new Date(now - min * 60000).toISOString(), dueAt: live ? new Date(now + due * 60000).toISOString() : null, overdue: live && due < 0, title: booking ? "Residence permit consultation" : merchant.display_name + " · 2", items: booking ? [{ id: "a", title: "Residence permit consultation", quantity: 1, unitPrice: 3000 }] : [{ id: "a", title: mart ? "Ofada rice 2 kg" : "Jollof rice", quantity: 2, unitPrice: 450 }, { id: "b", title: mart ? "Palm oil 1 L" : "Fried plantain", quantity: 1, unitPrice: 200 }], totals: { currency: "RUB", subtotal: booking ? 3000 : 1100, deliveryFee: booking ? 0 : 150 }, customer: { name: i % 2 ? "Amara Okafor" : "Ivan Petrov", phone: "+79161234567", email: "amara@example.com" }, delivery: { address: "Moscow, Tverskaya 12, apt 5", pickupLocation: null, pickupHours: null }, note: booking ? "My student permit expires in March. What are my options?" : mart ? "Please pack the oil upright" : "No pepper please", slot: booking ? { start: new Date(now + 2 * 86400000).toISOString(), end: new Date(now + 2 * 86400000 + 3600000).toISOString(), timezone: "Europe/Moscow" } : null, digitalContent: null, actions: status === "new" ? ["accept", "reject"] : status === "accepted" ? (booking ? ["fulfill"] : ["start", "out_for_delivery", "fulfill"]) : status === "preparing" ? (booking ? ["fulfill"] : ["out_for_delivery", "fulfill"]) : [], earnings: status === "cancelled" ? null : (function () { var g = booking ? 3000 : 1100; var f = Math.round(g * 0.08 * 100) / 100; return { currency: "RUB", gross: g, fee: f, net: g - f, percent: 8, estimated: status === "new" } })(), exception: null, rejectReason: status === "cancelled" ? "Out of stock today." : null }
  }
  var TVERSKAYA = "Tverskaya ul. 12, Moscow 125009"
  function pickupOf(slotStartMin, ready) { return { pointName: "Tverskaya 12", address: TVERSKAYA, slot: { start: new Date(now + slotStartMin * 60000).toISOString(), end: new Date(now + (slotStartMin + 30) * 60000).toISOString(), timezone: "Europe/Moscow" }, codeRequired: true, readyAt: ready ? new Date(now - 10 * 60000).toISOString() : null } }
  // Logistics orders (store only). They are accepted or preparing, so the New counts the screens test do not change; actions mutate them in place.
  var extra = null
  function extraOrders() {
    if (type !== "store") return []
    if (!extra) {
      var ready = order(8, "preparing", 70, "pickup", 30)
      ready.pickup = pickupOf(-5, true); ready.delivery = { address: null, pickupLocation: TVERSKAYA, pickupHours: null }; ready.note = null; ready.actions = ["ready", "handover"]
      var request = order(9, "accepted", 26, "delivery_request", 120)
      request.deliveryRequest = { window: "afternoon", note: "Intercom is broken. Please call from the gate.", arrangement: null }
      request.delivery = { address: "ul. Tverskaya 18, apt 42, entrance 3, Moscow 125009", pickupLocation: null, pickupHours: null }; request.note = null; request.totals.deliveryFee = 0; request.actions = ["start", "arrange_delivery", "fulfill"]
      var own = order(10, "preparing", 50, "delivery", 25)
      extra = [ready, request, own]
    }
    return extra
  }
  var bookingList = null
  function bookings() {
    if (bookingList) return bookingList
    var DAY = 86400000
    var make = function (i, status, startMs, mode, created, name) {
      var o = order(i, status, created, mode || "online_appointment", status === "new" ? 120 : 30)
      var start = new Date(now + startMs)
      o.slot = { start: start.toISOString(), end: new Date(start.getTime() + 3600000).toISOString(), timezone: "Europe/Moscow" }
      o.customer = { name: name, phone: "+79161234567", email: "client@example.com" }
      o.delivery = { address: null, pickupLocation: mode === "in_person_appointment" ? TVERSKAYA : null, pickupHours: null }
      o.dueAt = status === "new" ? new Date(now + 4 * 3600000).toISOString() : null
      o.overdue = false
      return o
    }
    bookingList = [
      make(1, "new", DAY, null, 3, "Amara Okafor"),
      make(2, "new", 2 * DAY, "in_person_appointment", 40, "Chidi Eze"),
      make(3, "accepted", DAY + 3 * 3600000, null, 300, "Ivan Petrov"),
      make(4, "accepted", 3 * DAY, "in_person_appointment", 900, "Wei Zhang"),
      make(5, "accepted", -3 * 3600000, null, 2000, "Fatima Bello"),
      make(6, "completed", -3 * DAY, null, 7000, "Maria Silva"),
      make(7, "cancelled", -6 * DAY, null, 9000, "John Mensah")
    ]
    bookingList[6].rejectReason = "I am away that day."
    return bookingList
  }
  function toBooking(o) { return { id: o.id, publicId: o.publicId, status: o.status, paymentState: o.paymentState, slot: o.slot, customerName: o.customer.name, serviceTitle: o.title, totals: o.totals, earnings: o.earnings, actions: o.actions, exception: o.exception, createdAt: o.createdAt, dueAt: o.dueAt, overdue: o.overdue } }
  function bookingsIn(scope) {
    return bookings().filter(function (o) {
      var ended = new Date(o.slot.end) < new Date()
      if (scope === "requests") return o.status === "new"
      if (scope === "upcoming") return o.status === "accepted" && !ended
      if (scope === "past") return o.status === "completed" || o.status === "cancelled" || ended
      return true
    }).sort(function (a, b) { return scope === "upcoming" ? a.slot.start.localeCompare(b.slot.start) : b.slot.start.localeCompare(a.slot.start) }).map(toBooking)
  }
  // One completed order carries an open dispute, so the banner and the held earning can be reviewed.
  var DISPUTE = { status: "open", reason: type === "expert" ? "service_not_provided" : "damaged", createdAt: new Date(now - 3600000).toISOString() }
  function allOrders() {
    var all = baseOrders()
    all.forEach(function (o) { if (o.id === "o6") o.dispute = DISPUTE })
    return all
  }
  function baseOrders() {
    if (type === "expert") return bookings()
    var list = [order(1, "new", 3, "delivery", 3), order(2, "new", 11, "delivery", -6), order(4, "new", 20, type === "expert" ? "online_appointment" : "pickup", 40), order(3, "accepted", 40), order(5, "preparing", 70), order(6, "completed", 600), order(7, "cancelled", 900)]
    if (type === "store") list[2].pickup = pickupOf(120, false)
    return list.concat(extraOrders())
  }
  var json = function (body, status) { return Promise.resolve(new Response(JSON.stringify(body), { status: status || 200, headers: { "Content-Type": "application/json" } })) }
  // Mirrors POST /api/merchant/orders/{id}/actions for the two logistics orders: handover (code 1234, or a reason), ready, arrange_delivery, fulfill.
  function logisticsAction(o, body) {
    var a = body.action
    if (a === "ready") { o.pickup.readyAt = new Date().toISOString() }
    else if (a === "out_for_delivery") { o.outForDeliveryAt = new Date().toISOString(); o.actions = ["fulfill"] }
    else if (a === "handover") {
      if (body.code) { if (body.code !== "1234") return json({ errorCode: "PICKUP_CODE_INVALID" }, 422) }
      else if (!(body.reason || "").trim()) return json({ errorCode: "REASON_REQUIRED" }, 422)
      o.status = "completed"; o.dueAt = null; o.actions = []
    } else if (a === "arrange_delivery") {
      if (!(body.carrier || "").trim()) return json({ errorCode: "CARRIER_REQUIRED" }, 422)
      if (body.feeAmount != null && !body.feeCurrency) return json({ errorCode: "DELIVERY_FEE_CURRENCY_INVALID" }, 422)
      if (body.trackingUrl && !/^https?:\/\//i.test(body.trackingUrl)) return json({ errorCode: "TRACKING_URL_INVALID" }, 422)
      var prev = o.deliveryRequest.arrangement
      o.deliveryRequest.arrangement = { carrier: body.carrier, feeAmount: body.feeAmount != null ? body.feeAmount : null, feeCurrency: body.feeCurrency || null, etaText: body.etaText || null, trackingUrl: body.trackingUrl || null, trackingRef: null, note: body.note || null, arrangedAt: prev ? prev.arrangedAt : new Date().toISOString(), updatedAt: new Date().toISOString() }
    } else if (a === "start") { o.status = "preparing"; o.actions = o.pickup ? ["ready", "handover"] : ["arrange_delivery", "fulfill"] }
    else if (a === "fulfill") { o.status = "completed"; o.dueAt = null; o.actions = [] }
    return json({ order: o })
  }
  var points = [
    { id: "pp1", name: "Tverskaya 12", address: TVERSKAYA, note: "Ring at the green door and ask for Mama T.", hoursText: null, schedule: { mon: [{ open: "10:00", close: "21:00" }], tue: [{ open: "10:00", close: "21:00" }], wed: [{ open: "10:00", close: "21:00" }], thu: [{ open: "10:00", close: "21:00" }], fri: [{ open: "10:00", close: "21:00" }], sat: [{ open: "11:00", close: "18:00" }] }, timeZone: "Europe/Moscow", slotMinutes: 30, prepMinutes: 30, daysAhead: 3, capacity: 2, active: true, sort: 0, slotsEnabled: true },
    { id: "pp2", name: "Arbat 7", address: "Arbat ul. 7, Moscow 119019", note: null, hoursText: null, schedule: null, timeZone: "Europe/Moscow", slotMinutes: 30, prepMinutes: 30, daysAhead: 3, capacity: 2, active: true, sort: 1, slotsEnabled: false },
    { id: "pp3", name: "Cherkizovo kitchen", address: "Bolshaya Cherkizovskaya 24, Moscow 107061", note: null, hoursText: null, schedule: { mon: [{ open: "10:00", close: "20:00" }], tue: [{ open: "10:00", close: "20:00" }], wed: [{ open: "10:00", close: "20:00" }], thu: [{ open: "10:00", close: "20:00" }], fri: [{ open: "10:00", close: "20:00" }], sat: [{ open: "10:00", close: "20:00" }] }, timeZone: "Europe/Moscow", slotMinutes: 60, prepMinutes: 60, daysAhead: 2, capacity: 4, active: false, sort: 2, slotsEnabled: true }
  ]
  var fulfilment = { deliveryRequests: false }
  function byTab(tab) { var all = allOrders(); return tab === "new" ? all.filter(function (o) { return o.status === "new" }) : tab === "active" ? all.filter(function (o) { return o.status === "accepted" || o.status === "preparing" }) : tab === "done" ? all.filter(function (o) { return o.status === "completed" }) : tab === "cancelled" ? all.filter(function (o) { return o.status === "cancelled" }) : all }
  var foodProducts = [
    { id: "p1", title: "Jollof rice", status: "live", list_price: 500, sale_price: 450, fixed_currency: "RUB", stock_quantity: 12, sold_out: false, image_url: null, review_status: "approved", category: "Meals", fulfillment_mode: "delivery", gallery: [], translations: {}, service_line_slug: "food", options: [{ id: "size", name: "Size", required: true, max: 1, choices: [{ id: "reg", name: "Regular", priceDelta: 0, available: true }, { id: "lg", name: "Large", priceDelta: 150, available: true }] }, { id: "extra", name: "Extras", required: false, max: 2, choices: [{ id: "pl", name: "Fried plantain", priceDelta: 120, available: true }, { id: "egg", name: "Boiled egg", priceDelta: 60, available: false }] }] },
    { id: "p2", title: "Egusi soup with pounded yam", status: "draft", list_price: 700, sale_price: null, fixed_currency: "RUB", stock_quantity: null, sold_out: false, image_url: null, review_status: "pending", category: "Meals", fulfillment_mode: "pickup", gallery: [], translations: {}, service_line_slug: "food" },
    { id: "p3", title: "Chin chin (200 g)", status: "live", list_price: 250, sale_price: null, fixed_currency: "RUB", stock_quantity: 0, sold_out: true, image_url: null, review_status: "rejected", review_note: "Photo is unclear.", category: "Snacks", fulfillment_mode: "delivery", gallery: [], translations: {}, service_line_slug: "food" },
    { id: "p4", title: "Kitchen gift card", status: "live", list_price: null, sale_price: null, pricing_type: "user_input", funded_min: 500, funded_max: 10000, default_input_currency: "RUB", fixed_currency: "RUB", stock_quantity: null, sold_out: false, image_url: null, review_status: "approved", category: "Other", fulfillment_mode: "digital", gallery: [], translations: {}, service_line_slug: "food", options: [] }
  ]
  var item = function (id, title, price, extra) { return Object.assign({ id: id, title: title, status: "live", list_price: price, sale_price: null, fixed_currency: "RUB", stock_quantity: 20, sold_out: false, image_url: null, review_status: "approved", category: "Groceries", fulfillment_mode: "delivery", gallery: [], translations: {}, service_line_slug: "mart", options: [] }, extra || {}) }
  var martProducts = [
    item("p1", "Ofada rice 2 kg", 650, { main_category: "staples", options: [{ id: "bag", name: "Bag", required: true, max: 1, choices: [{ id: "2", name: "2 kg", priceDelta: 0, available: true }, { id: "5", name: "5 kg", priceDelta: 850, available: true }] }] }),
    item("p2", "Palm oil 1 L", 480, { main_category: "sauces", status: "draft", review_status: "pending" }),
    item("p3", "Plantain chips", 190, { main_category: "snacks", stock_quantity: 0, sold_out: true, review_status: "rejected", review_note: "Photo is unclear." }),
    item("p4", "Mobile top-up", null, { main_category: "digital", category: "Other", fulfillment_mode: "digital", pricing_type: "user_input", funded_min: 100, funded_max: 5000, default_input_currency: "RUB", stock_quantity: null }),
    item("p5", "Dishwashing liquid", 220, { main_category: "other", category: "Household" })
  ]
  var products = mart ? martProducts : foodProducts
  var services = [{ id: "s1", title: "Residence permit consultation", is_published: true, pricing_type: "hourly", hourly_rate: 3000, hourly_currency: "RUB", default_duration_minutes: 60, fulfillment_type: "online", upcoming_slots: 14, review_status: "approved", meeting_instructions: "Zoom link sent after booking", timezone: "Europe/Moscow", translations: {} }, { id: "s3", title: "Court representation", is_published: false, pricing_type: "fixed", fixed_amount: 15000, fixed_currency: "RUB", default_duration_minutes: 120, fulfillment_type: "in_person", upcoming_slots: 0, review_status: "rejected", review_note: "Remove the promise of a guaranteed result.", meeting_instructions: "Meet at the court entrance", timezone: "Europe/Moscow", translations: {} }, { id: "s2", title: "Document check", is_published: false, pricing_type: "fixed", fixed_amount: 5000, fixed_currency: "RUB", default_duration_minutes: 30, fulfillment_type: "both", upcoming_slots: 0, review_status: "pending", meeting_instructions: "", timezone: "Europe/Moscow", translations: {} }]
  var routes = {
    "/api/merchant/me": function () { return { user: { id: "u1", email: "mama@example.com", name: "Mama T" }, merchants: [merchant], invites: [] } },
    "/api/merchant/orders": function (u) { var tab = new URLSearchParams((u.split("?")[1] || "")).get("status") || "new"; var l = byTab(tab); return { orders: l, total: l.length, counts: { new: byTab("new").length, active: byTab("active").length } } },
    "/api/merchant/products": function () { return { products: products, total: products.length } },
    "/api/merchant/application": function () { return { status: merchant.status, answers: { tier: 1, fields: {} }, application: null, checklist: [{ key: "profile", done: true }, { key: "logo", done: false }, { key: "tier", done: true }, { key: "kyb_fields", done: false }, { key: "kyb_documents", done: false }, { key: "service_cities", done: (merchant.service_cities || []).length > 0, optional: type !== "store" }, { key: "communities", done: (merchant.communities || []).length > 0, optional: true }, { key: "payout", done: true, optional: true }, { key: "first_listing", done: true }], ready: false, rejectionReason: null } },
    "/api/merchant/kyb": function () { return { tiers: [{ tier: 1, label: "Individual (any country)", requirements: { fields: [{ key: "full_name", label: "Full name", required: true }], documents: [{ kind: "passport", label: "Passport or national ID", required: true, expires: true }] } }, { tier: 2, label: "Registered business (any country)", requirements: { fields: [{ key: "registration_number", label: "Registration number", required: true }], documents: [{ kind: "registration_certificate", label: "Registration certificate", required: true, expires: false }] } }] } },
    "/api/merchant/documents": function () { return { documents: [{ id: "d1", kind: "passport", file_name: "passport.pdf", status: "pending", reason: null, expires_at: null }] } },
    "/api/merchant/pickup-points": function () { return { points: points } },
    "/api/merchant/carrier-guides": function () { return { overrides: {} } },
    "/api/merchant/fulfillment": function () { return { pickup: { location: "Moscow, Tverskaya 12", hours: "Mon–Sat 10:00–20:00" }, deliveryRequests: fulfilment.deliveryRequests, timeZone: "Europe/Moscow", notes: null, zones: [{ id: "z1", city: "Moscow", district: "Center", fee: 150, currency: "RUB", active: true }] } },
    "/api/merchant/team": function () { return { members: [{ user_id: "u1", role: "owner", users: { email: "mama@example.com", first_name: "Mama", last_name: "T" } }], invites: [] } },
    "/api/merchant/expert/services": function () { return { services: services } },
    "/api/merchant/expert/credentials": function () { return { credentials: [{ title: "Certified nutritionist", issuer: "NutriCert", year: 2018 }], yearsExperience: 6 } },
    "/api/merchant/expert/bookings": function (u) { var list = type === "expert" ? bookingsIn(new URLSearchParams((u.split("?")[1] || "")).get("scope")) : []; return { bookings: list, total: list.length } },
    "/api/merchant/earnings": function () { return { balances: [{ currency: "RUB", pending: 3420, available: 18250.5, inPayout: 5000, paidOut: 42000, lifetimeNet: 68670.5 }], minPayout: { RUB: 1000 }, holdDays: 2 } },
    "/api/merchant/earnings/items": function () { var sl = type === "expert" ? "experts" : storeLine; return JSON.parse(JSON.stringify({ items: [{ id: "e1", order_id: "o1", currency: "RUB", subtotal: 1100, delivery_fee: 150, commission: 88, net: 1162, fee_rule: { line: "food", source: "service_line", percent: 8, fixed: null, currency: "RUB" }, status: "available", fulfilled_at: new Date(now - 86400000).toISOString(), release_at: new Date(now - 3600000).toISOString(), released_at: null, marketplace_orders: { public_id: "CIU-1001", line: "food" } }, { id: "e2", order_id: "o6", currency: "RUB", subtotal: 900, delivery_fee: 0, commission: 72, net: 828, fee_rule: { line: "food", source: "service_line", percent: 8, fixed: null, currency: "RUB" }, status: "pending", fulfilled_at: new Date(now - 3600000).toISOString(), release_at: new Date(now + 86400000).toISOString(), released_at: null, marketplace_orders: { public_id: "CIU-1006", line: "food" } }, { id: "e3", order_id: "o9", currency: "RUB", subtotal: 700, delivery_fee: 0, commission: 56, net: 644, fee_rule: { line: "food", source: "service_line", percent: 8, fixed: null, currency: "RUB" }, status: "reversed", reversed_reason: "Order refunded to the customer.", fulfilled_at: new Date(now - 3 * 86400000).toISOString(), release_at: null, released_at: null, marketplace_orders: { public_id: "CIU-0998", line: "food" } }], total: 3 }).replace(/"line":"food"/g, '"line":"' + sl + '"')) },
    "/api/merchant/payout-methods": function () { var guard = new URLSearchParams(location.search).get("code") === "1"; return { codeRequired: guard, codeSentTo: guard ? "m***@example.com" : null, holderName: "Mama T", methods: [{ id: "pm1", kind: "sbp", currency: "RUB", label: "SBP · Sber", last4: "4567", verified: true, is_default: true }, { id: "pm2", kind: "bank", currency: "USD", label: "USD account", last4: "9012", verified: false, is_default: false }] } },
    "/api/merchant/payouts": function () { return { payouts: [{ id: "po1", currency: "RUB", amount: 5000, fee: 0, net: 5000, status: "requested", reference: null, reason: null, method_snapshot: { kind: "sbp", label: "SBP · Sber", last4: "4567" }, requested_at: new Date(now - 7200000).toISOString(), decided_at: null, paid_at: null }, { id: "po0", currency: "RUB", amount: 42000, fee: 0, net: 42000, status: "paid", reference: "SBP-889", reason: null, method_snapshot: { kind: "sbp", label: "SBP · Sber", last4: "4567" }, requested_at: new Date(now - 864000000).toISOString(), decided_at: null, paid_at: new Date(now - 800000000).toISOString() }] } }
  }
  var qs = new URLSearchParams(location.search)
  var paused = merchant.status === "paused"
  Object.assign(routes, {
    "/api/merchant/notifications": function () { return { prefs: { email: true, muted_kinds: [] }, kinds: ["order_new", "booking_new", "message_new", "payout_update", "merchant_status", "listing_review"].concat(type === "store" ? ["delivery_unarranged"] : []) } },
    "/api/merchant/reviews": function (u) {
      var needs = new URLSearchParams((u.split("?")[1] || "")).get("status") === "needs_reply"
      var all = [
        { id: "r1", rating: 5, body: "Best jollof in Moscow. Arrived hot and on time.", language: "en", created_at: new Date(now - 2 * 86400000).toISOString(), customer_first_name: "Amara", reply: null, reply_at: null, reply_editable: false, reply_editable_until: null },
        { id: "r2", rating: 4, body: "Tasty, a little late.", language: "en", created_at: new Date(now - 3 * 86400000).toISOString(), customer_first_name: "Ivan", reply: "Thank you Ivan, we are working on delivery times.", reply_at: new Date(now - 5 * 3600000).toISOString(), reply_editable: true, reply_editable_until: new Date(now + 19 * 3600000).toISOString() },
        { id: "r3", rating: 5, body: "", language: "en", created_at: new Date(now - 9 * 86400000).toISOString(), customer_first_name: null, reply: "Thanks!", reply_at: new Date(now - 8 * 86400000).toISOString(), reply_editable: false, reply_editable_until: new Date(now - 7 * 86400000).toISOString() }
      ]
      var list = needs ? all.filter(function (r) { return !r.reply }) : all
      return { summary: { avg: 4.7, count: 3, distribution: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 2 } }, reviews: list, total: list.length, needs_reply: 1 }
    },
    "/api/merchant/saved-replies": function () { return { available: true, replies: [{ id: "sr1", title: "Door code", bodies: { en: "The door code is 12.", ru: "Код двери 12." } }] } },
    "/api/merchant/pickup-hold": function () { return { available: true, days: 3 } },
    "/api/merchant/security": function () { return { available: true, required: false, canChange: merchant.role === "owner" } },
    "/api/merchant/messages": function () { return { threads: [{ orderId: "o1", publicId: "CIU-1001", customerName: "Amara Okafor", lastMessage: "Hi! Can you make it less spicy please?", lastFrom: "customer", lastAt: new Date(now - 600000).toISOString(), unread: 2, status: "new", closed: false }, { orderId: "o3", publicId: "CIU-1003", customerName: "Ivan Petrov", lastMessage: "Thank you, see you soon", lastFrom: "merchant", lastAt: new Date(now - 7200000).toISOString(), unread: 0, status: "accepted", closed: false }], unread: 2 } }
  })
  // Mirrors GET /api/merchant/home: sections appear only when the role may see them.
  routes["/api/merchant/home"] = function () {
    var r = { timeZone: "Europe/Moscow" }
    if (merchant.permissions.indexOf("earnings") > -1) r.today = { orders: 2, gross: 2150, fee: 160, net: 1990, currency: "RUB" }
    if (merchant.permissions.indexOf("catalog") > -1 && type === "store") r.lowStock = [{ id: "p1", title: mart ? "Ofada rice 2 kg" : "Egusi soup", stock: 2 }]
    if (merchant.permissions.indexOf("documents") > -1) r.documentsExpiring = [{ id: "d1", kind: "food_safety_certificate", expiresAt: new Date(now + 12 * 86400000).toISOString().slice(0, 10) }]
    if (merchant.permissions.indexOf("orders") > -1) { r.ordersToday = 5; r.delta = { orders: { direction: "up", amount: 2 } } }
    if (merchant.permissions.indexOf("orders") > -1 && type === "store") {
      var waiting = extraOrders()[1]
      if (waiting && !waiting.deliveryRequest.arrangement && waiting.status !== "completed") r.arrangeDelivery = { count: 1, orderId: waiting.id, publicId: waiting.publicId, customerName: waiting.customer.name, since: new Date(now - 25 * 60000).toISOString() }
      r.pickupsToday = { count: 2, next: { start: new Date(now + 120 * 60000).toISOString(), customerName: "Chen Hui", pointName: "Tverskaya 12" } }
    }
    return r
  }
  var real = window.fetch.bind(window)
  window.fetch = function (url, init) {
    var u = String(url)
    var m = u.match(/\/api\/merchant\/[a-z0-9\/-]+?(?=\?|$)/)
    var path = m && m[0]
    var method = ((init && init.method) || "GET").toUpperCase()
    var sup = u.match(/\/api\/support\/[a-z0-9\/-]+?(?=\?|$)/)
    if (sup) {
      var sp = sup[0]
      var spBody = {}
      try { spBody = JSON.parse((init && init.body) || "{}") } catch (e) {}
      var mins = function (n) { return new Date(now - n * 60000).toISOString() }
      var req1 = { id: "11111111-1111-4111-8111-111111111111", public_id: "SUP-2041", topic: "account", subject: "Payout to my Sberbank card is delayed", status: "awaiting_customer", customer_unread: 1, last_message_at: mins(40), last_message_preview: "Could you send a screenshot of the payout screen?" }
      var req2 = { id: "22222222-2222-4222-8222-222222222222", public_id: "SUP-2017", topic: "other", subject: "How do I add a second pickup point?", status: "resolved", customer_unread: 0, last_message_at: mins(60 * 30), last_message_preview: "Marked as resolved" }
      if (sp === "/api/support/unread") return json({ count: 1 })
      if (sp === "/api/support/attachments") return method === "GET" ? json({ enabled: true }) : json({ id: "att-" + Date.now() })
      if (sp === "/api/support/requests" && method === "GET") return json({ requests: [req1, req2] })
      if (sp === "/api/support/requests" && method === "POST") return json({ id: req1.id })
      var spt = sp.match(/^\/api\/support\/requests\/([^/]+)(\/[a-z]+)?$/)
      if (spt && !spt[2] && method === "GET") {
        var rq = spt[1] === req2.id ? req2 : req1
        var msgs = rq === req2
          ? [{ id: 1, sender_kind: "customer", body: "How do I add a second pickup point?", created_at: mins(60 * 31), attachments: [] }, { id: 2, sender_kind: "agent", body: "Open More, then Fulfillment, and choose Add a pickup point. Each point has its own hours.", created_at: mins(60 * 30.5), attachments: [] }, { id: 3, sender_kind: "system", body: "resolved", created_at: mins(60 * 30), attachments: [] }]
          : [{ id: 1, sender_kind: "customer", body: "Business: Mama T's Kitchen (ID m1)\n\nMy payout to the Sberbank card has been pending for three days.", created_at: mins(120), attachments: [] }, { id: 2, sender_kind: "agent", body: "Thanks for writing. Could you send a screenshot of the payout screen?", created_at: mins(40), attachments: [] }]
        return json({ request: { id: rq.id, public_id: rq.public_id, subject: rq.subject, status: rq.status, customer_unread: rq.customer_unread }, messages: msgs })
      }
      if (spt && spt[2]) return json({ ok: true, id: Date.now() })
    }
    if (!path && /\/api\/auth\/sign-out-others/.test(u)) return json({ ok: true })
    // Supabase's "who am I", asked when the security page lists authenticators.
    if (/\/auth\/v1\/user(\?|$)/.test(u)) return json(window.__MOCK_SESSION__.user)
    if (path && /^\/api\/merchant\//.test(path)) {
      if (path === "/api/merchant/payout-methods/code") return json({ sentTo: "m***@example.com" })
      var th = path.match(/^\/api\/merchant\/messages\/([^/]+)$/)
      if (th && method === "GET") return Promise.resolve(new Response(JSON.stringify({ closed: false, available: true, order: { id: th[1], publicId: "CIU-100" + th[1].slice(1), customerName: "Amara", status: "new" }, messages: [{ id: 1, senderKind: "customer", body: "Hi! Can you make it less spicy please?", language: "en", createdAt: new Date(now - 86400000).toISOString(), readAt: null }, { id: 2, senderKind: "merchant", body: "Of course, no problem.", language: "en", createdAt: new Date(now - 3600000).toISOString(), readAt: new Date(now - 3000000).toISOString() }, { id: 3, senderKind: "customer", body: "Thank you!", language: "en", createdAt: new Date(now - 600000).toISOString(), readAt: null }] }), { status: 200, headers: { "Content-Type": "application/json" } }))
      if (th && method === "POST") return Promise.resolve(new Response(JSON.stringify({ message: { id: Date.now(), senderKind: "merchant", body: JSON.parse((init && init.body) || "{}").body || "", language: "en", createdAt: new Date().toISOString(), readAt: null } }), { status: 200, headers: { "Content-Type": "application/json" } }))
      var sv = path.match(/^\/api\/merchant\/expert\/services\/([^/]+)(\/schedule|\/slots)?$/)
      if (sv && method === "GET") {
        var body
        if (sv[2] === "/schedule") body = { schedule: { timezone: "Europe/Moscow", window_start_date: new Date(now).toISOString().slice(0, 10), window_end_date: new Date(now + 60 * 86400000).toISOString().slice(0, 10), slot_duration_minutes: 60 }, weekly_rules: [1, 2, 3, 4, 5].map(function (d) { return { day_of_week: d, local_start_time: "10:00", local_end_time: "18:00", sort_order: 0 } }), preview: [0, 1, 2].map(function (i) { return { start: new Date(now + (i + 1) * 86400000).toISOString(), end: new Date(now + (i + 1) * 86400000 + 3600000).toISOString() } }) }
        else if (sv[2] === "/slots") body = { slots: [0, 1, 2, 3].map(function (i) { return { id: "sl" + i, expert_service_id: sv[1], slot_start: new Date(now + (i + 1) * 86400000).toISOString(), slot_end: new Date(now + (i + 1) * 86400000 + 3600000).toISOString(), status: i === 2 ? "booked" : "available", source: "rule" } }) }
        else body = { service: services.find(function (x) { return x.id === sv[1] }) || services[0] }
        return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } }))
      }
      var wsv = path.match(/^\/api\/merchant\/expert\/services(?:\/([^/]+))?$/)
      if (wsv && (method === "PATCH" || method === "POST")) {
        var sb = {}
        try { sb = JSON.parse((init && init.body) || "{}") } catch (e) {}
        var svc = wsv[1] ? services.find(function (x) { return x.id === wsv[1] }) || services[0] : Object.assign({}, services[0], { id: "s" + Date.now(), review_status: "pending" })
        if (!wsv[1]) services.push(svc)
        Object.assign(svc, sb)
        return json({ service: svc })
      }
      var one = path.match(/^\/api\/merchant\/(orders|products)\/([^/]+)$/)
      if (method === "GET" && one) {
        var list = one[1] === "orders" ? allOrders() : products
        var hit = list.find(function (x) { return x.id === one[2] }) || list[0]
        return Promise.resolve(new Response(JSON.stringify(one[1] === "orders" ? { order: hit, events: [{ id: "ev1", kind: "paid", created_at: new Date(now - 600000).toISOString(), message: "Payment received." }].concat(type === "expert" && hit.id === "o3" ? [{ id: "ev2", kind: "meeting_link", created_at: new Date(now - 300000).toISOString(), message: "https://meet.example.com/ciuna-demo\nJoin five minutes early." }] : []) } : { product: hit }), { status: 200, headers: { "Content-Type": "application/json" } }))
      }
      if (method === "GET" && routes[path]) return Promise.resolve(new Response(JSON.stringify(routes[path](u)), { status: 200, headers: { "Content-Type": "application/json" } }))
      var pp = path.match(/^\/api\/merchant\/pickup-points(?:\/([^/]+))?$/)
      if (pp && method !== "GET") {
        var pbody = {}
        try { pbody = JSON.parse((init && init.body) || "{}") } catch (e) {}
        var cur = pp[1] ? points.find(function (x) { return x.id === pp[1] }) : null
        if (method === "DELETE") {
          if (!cur) return json({ errorCode: "NOT_FOUND" }, 404)
          // A point that orders refer to is switched off, not deleted.
          if (cur.id === "pp1") { cur.active = false; return json({ deactivated: true }) }
          points = points.filter(function (x) { return x !== cur })
          return json({ deactivated: false })
        }
        if ("name" in pbody && !String(pbody.name).trim()) return json({ errorCode: "POINT_NAME_REQUIRED" }, 422)
        if ("address" in pbody && !String(pbody.address).trim()) return json({ errorCode: "POINT_ADDRESS_REQUIRED" }, 422)
        if (points.some(function (x) { return x !== cur && pbody.name && x.name.toLowerCase() === String(pbody.name).trim().toLowerCase() })) return json({ errorCode: "POINT_NAME_TAKEN" }, 409)
        if (method === "POST") {
          cur = { id: "pp" + Date.now(), name: "", address: "", note: null, hoursText: null, schedule: null, timeZone: "Europe/Moscow", slotMinutes: 30, prepMinutes: 30, daysAhead: 3, capacity: 2, active: true, sort: points.length, slotsEnabled: false }
          points.push(cur)
        }
        if (!cur) return json({ errorCode: "NOT_FOUND" }, 404)
        Object.assign(cur, pbody)
        if (cur.note === "") cur.note = null
        cur.slotsEnabled = !!(cur.schedule && Object.keys(cur.schedule).length)
        return json({ point: cur })
      }
      var act = path.match(/^\/api\/merchant\/orders\/([^/]+)\/actions$/)
      if (act && method === "POST") {
        var target = extraOrders().find(function (x) { return x.id === act[1] })
        if (target) {
          var abody = {}
          try { abody = JSON.parse((init && init.body) || "{}") } catch (e) {}
          return logisticsAction(target, abody)
        }
        var booked = type === "expert" && bookings().find(function (x) { return x.id === act[1] })
        if (booked) {
          var bbody = {}
          try { bbody = JSON.parse((init && init.body) || "{}") } catch (e) {}
          booked.status = bbody.action === "accept" ? "accepted" : bbody.action === "reject" ? "cancelled" : "completed"
          booked.actions = booked.status === "accepted" ? ["fulfill"] : []
          booked.dueAt = null
          return json({ order: booked })
        }
      }
      if (path === "/api/merchant/fulfillment" && method === "PUT") {
        try { var fb = JSON.parse((init && init.body) || "{}"); if (typeof fb.deliveryRequests === "boolean") fulfilment.deliveryRequests = fb.deliveryRequests } catch (e) {}
        return json({ ok: true })
      }
      if (path === "/api/merchant/profile" && method === "PATCH") {
        var pb = {}
        try { pb = JSON.parse((init && init.body) || "{}") } catch (e) {}
        if ("service_cities" in pb) {
          var cs = Array.isArray(pb.service_cities) ? pb.service_cities.map(function (c) { return String(c).trim() }).filter(Boolean) : null
          if (!cs || cs.length > 20 || cs.some(function (c) { return c.length < 2 || c.length > 60 })) return json({ errorCode: "CITIES_INVALID" }, 422)
          merchant.service_cities = cs.filter(function (c, i) { return cs.findIndex(function (d) { return d.toLowerCase() === c.toLowerCase() }) === i })
        }
        if ("headline" in pb) {
          if (type !== "expert") return json({ errorCode: "HEADLINE_EXPERTS_ONLY" }, 422)
          if (String(pb.headline).length > 80) return json({ errorCode: "HEADLINE_INVALID" }, 422)
          merchant.headline = String(pb.headline).trim() || null
        }
        Object.keys(pb).forEach(function (k) { if (k !== "service_cities" && k !== "headline" && k in merchant) merchant[k] = pb[k] })
        return json({ merchant: merchant })
      }
      // Product drafts, kept across reloads like the real table.
      var draftsKey = "mock.drafts." + line
      var draftPath = path.match(/^\/api\/merchant\/product-drafts(?:\/([^/]+))?$/)
      if (draftPath) {
        var all = JSON.parse(localStorage.getItem(draftsKey) || "[]")
        var rest = all.filter(function (d) { return d.id !== draftPath[1] })
        var out = { ok: true }
        if (method === "PUT") {
          var sent = JSON.parse((init && init.body) || "{}")
          out = { updatedAt: new Date().toISOString() }
          localStorage.setItem(draftsKey, JSON.stringify([{ id: draftPath[1], product_id: sent.productId, base: sent.base, form: sent.form, updated_at: out.updatedAt }].concat(rest)))
        } else if (method === "DELETE") localStorage.setItem(draftsKey, JSON.stringify(rest))
        else out = { drafts: all, available: true }
        return Promise.resolve(new Response(JSON.stringify(out), { status: 200, headers: { "Content-Type": "application/json" } }))
      }
      var patchProduct = path.match(/^\/api\/merchant\/products\/([^/]+)$/)
      if (method === "PATCH" && patchProduct) {
        var base = products.find(function (x) { return x.id === patchProduct[1] }) || products[0]
        var change = {}
        try { change = JSON.parse((init && init.body) || "{}") } catch (e) {}
        Object.assign(base, change)
        return Promise.resolve(new Response(JSON.stringify({ product: base }), { status: 200, headers: { "Content-Type": "application/json" } }))
      }
      if (method !== "GET") return Promise.resolve(new Response(JSON.stringify({ ok: true, order: order(1, "accepted", 3), product: products[0], fee: 0, net: 0 }), { status: 200, headers: { "Content-Type": "application/json" } }))
    }
    return real(url, init)
  }
  var sessionKey = Object.keys(localStorage).find(function (k) { return /^sb-.*-auth-token$/.test(k) })
  document.addEventListener("DOMContentLoaded", function () {})
  window.__MOCK_SESSION__ = { access_token: jwt, refresh_token: "r", expires_at: exp, expires_in: 86400, token_type: "bearer", user: { id: "u1", email: "mama@example.com", aud: "authenticated", app_metadata: {}, user_metadata: {} } }
  var ref = (document.querySelector('meta[name="supabase-ref"]') || {}).content
  var storageKey = key
  try { localStorage.setItem(storageKey, JSON.stringify(window.__MOCK_SESSION__)) } catch (e) {}
})()
