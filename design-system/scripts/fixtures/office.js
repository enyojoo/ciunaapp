/* Capture-only example records for Office. capture-screens.mjs appends this to office/public/dev-mock.js as the browser
   loads it, so the pages show rows instead of empty states. Nothing here is real; a path with no entry keeps the empty
   answer the mock gives. */
;(function () {
  var now = Date.now(), MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR
  var iso = function (ago) { return new Date(now - ago).toISOString() }
  var owner = { id: "a1", name: "Mock Admin", email: "admin@example.com", claimed_at: iso(HOUR), mine: true }
  var sla = function (waited, limit) { return { limit_hours: limit, waited_hours: waited, over_by_hours: waited > limit ? waited - limit : null, breached: waited > limit } }
  var merchant = function (id, type, name, status, ago, extra) { return Object.assign({ id: id, type: type, slug: name.toLowerCase().replace(/[^a-z]+/g, "-"), display_name: name, country: "NG", operating_country: "RU", languages: ["en", "ru"], status: status, kyb_tier: 1, contact_email: "owner@example.com", contact_phone: "+79991234567", owner_team: "ops", office_managed: false, submitted_at: iso(ago), approved_at: status === "live" ? iso(ago - HOUR) : null, created_at: iso(ago + DAY), owner: null, sla: null }, extra || {}) }
  var merchants = [
    merchant("m1", "store", "Mama T's Kitchen", "in_review", 5 * HOUR, { owner: owner, sla: sla(5, 24) }),
    merchant("m2", "expert", "Dr. Amina Yusuf", "in_review", 30 * HOUR, { sla: sla(30, 24) }),
    merchant("m3", "store", "Baraka Mart", "live", 40 * DAY),
    merchant("m4", "store", "Accra Pot", "live", 70 * DAY),
    merchant("m5", "store", "Lagos Grill", "paused", 90 * DAY),
    merchant("m6", "expert", "Kofi Mensah", "live", 20 * DAY)
  ]
  var users = [["Amara", "Okafor", "verified"], ["Chidi", "Eze", "pending"], ["Wei", "Zhang", "verified"], ["Fatima", "Bello", "rejected"], ["John", "Mensah", "verified"], ["Maria", "Silva", "pending"]].map(function (u, i) {
    return { id: "u" + (i + 1), email: u[0].toLowerCase() + "@example.com", first_name: u[0], last_name: u[1], phone: "+7916123450" + i, status: "active", verification_status: u[2], kyc_status: u[2] === "verified" ? "approved" : u[2], base_currency: "RUB", country_code: "NG", created_at: iso((i + 2) * 3 * DAY), last_login: iso(i * HOUR), email_confirmed_at: iso(30 * DAY) }
  })
  var recipient = { full_name: "Chidi Okafor", bank_name: "GTBank", account_number: "0123456789", currency: "NGN" }
  var transactions = [["pending", 20 * MIN, 15000], ["processing", 2 * HOUR, 8000], ["completed", DAY, 25000], ["completed", 2 * DAY, 4000], ["failed", 3 * DAY, 12000], ["completed", 8 * DAY, 30000]].map(function (t, i) {
    var u = users[i % users.length]
    return { id: "t" + i, transaction_id: "CIU-SEND200" + i, type: "send", transaction_source: null, status: t[0], created_at: iso(t[1]), updated_at: iso(t[1]), completed_at: t[0] === "completed" ? iso(t[1] - HOUR) : null, user_id: u.id, user: { first_name: u.first_name, last_name: u.last_name, email: u.email }, send_amount: t[2], send_currency: "RUB", receive_amount: Math.round(t[2] * 16.7), receive_currency: "NGN", total_amount: t[2], fee_amount: 0, exchange_rate: 16.7, recipient: recipient }
  })
  var currencies = [["RUB", "Russian ruble", "₽"], ["NGN", "Nigerian naira", "₦"], ["GHS", "Ghanaian cedi", "GH₵"], ["KES", "Kenyan shilling", "KSh"], ["USD", "US dollar", "$"]].map(function (c, i) { return { id: "cur" + i, code: c[0], name: c[1], symbol: c[2], can_send: i === 0 || c[0] === "USD", can_receive: i > 0, status: "active", created_at: iso(90 * DAY), updated_at: iso(DAY) } })
  var rates = [["RUB", "NGN", 16.7], ["RUB", "GHS", 0.13], ["RUB", "KES", 1.42], ["RUB", "USD", 0.011], ["USD", "NGN", 1540]].map(function (r, i) { return { id: "fx" + i, from_currency: r[0], to_currency: r[1], rate: r[2], fee_type: "free", fee_amount: 0, status: "active", market_rate: r[2] * [1.018, 1.021, 1.016, 1.03, 1.012][i], market_rate_at: iso(3 * MIN), min_amount: 500, max_amount: 300000, created_at: iso(DAY), updated_at: iso(HOUR) } })
  var submissions = users.slice(0, 4).map(function (u, i) { return { id: "k" + i, user_id: u.id, type: i % 2 ? "address" : "identity", status: ["in_review", "pending", "approved", "rejected"][i], country_code: "NG", id_type: "passport", created_at: iso((i + 1) * DAY), updated_at: iso(i * DAY), user: u } })
  var products = [["p1", "Jollof rice", "food", "v1", 450], ["p2", "Egusi soup with pounded yam", "food", "v1", 700], ["p3", "Waakye bowl", "food", "v2", 520], ["m1", "Ofada rice 2 kg", "mart", "v4", 650], ["m2", "Palm oil 1 L", "mart", "v4", 480], ["m3", "Plantain chips", "mart", "v4", 190]].map(function (p) { return { id: p[0], title: p[1], service_line_slug: p[2], vendor_id: p[3], category: p[2] === "food" ? "Meals" : "Groceries", status: "active", pricing_type: "fixed", fixed_amount: p[4], list_price: p[4], sale_price: null, fixed_currency: "RUB", fee_percent: 8, stock_quantity: 20, sold_out: false, image_url: null, updated_at: iso(DAY) } })
  var vendors = [["v1", "food", "Mama T's Kitchen"], ["v2", "food", "Accra Pot"], ["v3", "food", "Lagos Grill"], ["v4", "mart", "Baraka Mart"]].map(function (v) { return { id: v[0], service_line_slug: v[1], name: v[2], slug: v[2].toLowerCase().replace(/[^a-z]+/g, "-"), photo_url: null, short_bio: "Based in Moscow", location: "Moscow", communities: [], is_published: true, is_verified: true } })
  var listings = [["l1", "Suya skewers", "food", "Lagos Grill", 380, 6], ["l2", "Palm oil 1 L", "mart", "Baraka Mart", 480, 28], ["l3", "Puff puff (6)", "food", "Mama T's Kitchen", 220, 2]].map(function (l, i) { return { id: l[0], title: l[1], short_description: "Made fresh to order.", long_description: "Prepared in small batches.", category: "Meals", status: "draft", review_status: "pending", review_note: null, fixed_amount: l[4], list_price: l[4], sale_price: null, fixed_currency: "RUB", image_url: null, gallery: [], service_line_slug: l[2], hub_vendors: { name: l[3] }, merchants: { display_name: l[3] }, waiting_since: iso(l[5] * HOUR), sla: sla(l[5], 24), owner: i === 0 ? owner : null } })
  var payouts = [["po1", "Mama T's Kitchen", 5000, "requested"], ["po2", "Baraka Mart", 18200, "requested"], ["po3", "Accra Pot", 7400, "approved"]].map(function (p, i) { return { id: p[0], merchant_id: "m" + (i + 1), currency: "RUB", amount: p[2], fee: 0, net: p[2], status: p[3], reference: null, reason: null, method_snapshot: { kind: "sbp", label: "SBP · Sber", last4: "4567" }, requested_at: iso((i + 1) * 3 * HOUR), decided_at: null, paid_at: null, merchants: { display_name: p[1], country: "NG" }, merchant_payout_methods: { verified: true } } })
  var support = [["s1", "SUP-2041", "transfer", "My transfer has not arrived", "open", 1], ["s2", "SUP-2038", "order", "Missing item in my order", "awaiting_customer", 0], ["s3", "SUP-2017", "account", "Change my email", "resolved", 0]].map(function (s, i) { return { id: s[0], public_id: s[1], topic: s[2], subject: s[3], status: s[4], assigned_to: null, agent_unread: s[5], last_message_at: iso((i + 1) * HOUR), created_at: iso((i + 1) * DAY), resolved_at: null, last_message_preview: "Could you confirm the recipient's bank?", customer: { name: users[i].first_name + " " + users[i].last_name, email: users[i].email } } })
  var reviews = [["r1", 5, "Best jollof in Moscow.", "published", "Mama T's Kitchen"], ["r2", 2, "Arrived cold.", "published", "Lagos Grill"], ["r3", 4, "Good selection.", "hidden", "Baraka Mart"]].map(function (r, i) { return { id: r[0], merchant_id: "m1", target_type: "vendor", rating: r[1], body: r[2], language: "en", status: r[3], hidden_reason: r[3] === "hidden" ? "Contains a phone number" : null, reply: null, has_reply: false, created_at: iso((i + 1) * DAY), customer: users[i].first_name, merchant: { name: r[4], type: "store", slug: "store" } } })
  var audit = [["merchant.approve", "merchant"], ["listing.reject", "listing"], ["payout.mark_paid", "payout"], ["rates.update", "exchange_rate"]].map(function (a, i) { return { id: 100 - i, actor_kind: "admin", actor_id: "a1", actor_role: "super_admin", actor_name: "Mock Admin", actor_email: "admin@example.com", merchant_id: "m1", merchant_name: "Mama T's Kitchen", action: a[0], entity_type: a[1], entity_id: "e" + i, details: {}, created_at: iso((i + 1) * HOUR) } })
  var experts = [["x1", "Dr. Amina Yusuf", "Immigration lawyer", "documents"], ["x2", "Kofi Mensah", "Translator", "translation"], ["x3", "Grace Bello", "Braids and natural hair", "beauty"]].map(function (e, i) { return { id: e[0], slug: e[1].toLowerCase().replace(/[^a-z]+/g, "-"), display_name: e[1], headline: e[2], category: e[2], main_category: e[3], is_published: i < 2, updated_at: iso((i + 1) * DAY) } })
  var queue = function (count, hours, limit) { return { count: count, oldest: iso(hours * HOUR), over_sla: hours > limit ? 1 : 0, limit_hours: limit, mine: 0 } }

  var lines = [["food", "Food", "Restaurants near you", "live"], ["mart", "Mart", "Foodstuffs and more", "live"], ["send", "Send", "Money home", "live"], ["assistant", "Assistant", "Send packages and docs", "off"], ["experts", "Experts", "Hire stylist, tutor", "live"], ["insurance", "Insurance", "Get everyday protection", "off"], ["experiences", "Experiences", "Find your next adventure", "off"], ["gift-packs", "Gift Packs", "Send gifts to someone", "off"], ["move", "Move", "Rides and relocation", "soon"], ["home", "Home", "Renting, utilities", "soon"]].map(function (l, i) { return { id: "l" + i, slug: l[0], title: l[1], short_description: l[2], is_enabled: l[3] === "live", coming_soon: l[3] === "soon", sort_order: i, icon_url: null, icon_key: null, grid_kind: "hub_category", route_path: "/hub/" + l[0], href: null, translations: {}, region_states: {} } })
  var staff = [["Mock Admin", "super_admin", null], ["Anna Kuznetsova", "compliance", ["RU"]], ["Daniel Osei", "finance", null], ["Lena Morozova", "support", ["RU"]]].map(function (a, i) { return { id: "a" + (i + 1), name: a[0], email: a[0].split(" ")[0].toLowerCase() + "@example.com", role: a[1], status: "active", regions: a[2], created_at: iso((i + 3) * 30 * DAY), last_active_at: iso(i * 5 * HOUR + MIN) } })
  var alert = function (n, rule, u, tx, status, ago, details, extra) { return Object.assign({ id: "al" + n, ref: "AL-" + n, rule_key: rule, user_id: users[u].id, transaction_id: transactions[tx].transaction_id, status: status, created_at: iso(ago), details: details, user: users[u], transfer: transactions[tx] }, extra || {}) }
  var alerts = [
    alert(204, "large_transfer", 0, 0, "open", 20 * MIN, { limit: 15000, currency: "RUB" }),
    alert(203, "velocity", 1, 1, "open", 5 * HOUR, { count: 6, hours: 1 }),
    alert(199, "shared_recipient", 4, 2, "open", 30 * HOUR, { customers: 3, days: 30 }),
    alert(187, "new_account", 3, 4, "escalated", 2 * DAY, { limit: 10000, currency: "RUB", account_days: 2 }, { escalated_by_name: "Anna Kuznetsova", escalated_at: iso(DAY), escalation_note: "First transfer is the whole monthly limit. Asked the customer for the source of funds." }),
    alert(171, "large_transfer", 2, 5, "cleared", 8 * DAY, { limit: 15000, currency: "RUB" }, { cleared_by_name: "Daniel Osei", cleared_at: iso(7 * DAY), clear_note: "Tuition payment, invoice on file." })
  ]
  var api = {
    "/api/admin/hub/service-lines": function () { return { serviceLines: lines } },
    "/api/admin/admin-users": function () { return { adminUsers: staff } },
    "/api/admin/security/reset": function () { return { enabled: true } },
    "/api/admin/compliance/alerts": function (q) { return { available: true, counts: { open: 3, escalated: 1 }, alerts: alerts.filter(function (a) { return a.status === (q.get("status") || "open") }) } },
    "/api/admin/compliance/rules": function () { return { available: true, secondReview: true, rules: [{ key: "large_transfer", enabled: true, params: { amount: 15000, currency: "RUB" } }, { key: "velocity", enabled: true, params: { count: 5, hours: 1 } }, { key: "new_account", enabled: true, params: { amount: 10000, currency: "RUB", days: 7 } }, { key: "shared_recipient", enabled: false, params: { count: 3, days: 30 } }] } },
    "/api/admin/approvals": function () { return { enabled: true, available: true, requests: [{ id: "q1", kind: "exchange_rates.upsert", status: "pending", summary: "Change RUB to NGN", payload: { rates: [{ from_currency: "RUB", to_currency: "NGN", rate: 16.62 }] }, requested_by: "a3", requested_by_name: "Daniel Osei", requested_at: iso(35 * MIN), mine: false }] } },
    "/api/admin/queues": function () { return { queues: { merchants: queue(2, 30, 24), listings: queue(3, 28, 24), payouts: queue(2, 9, 48), kyc: queue(2, 26, 24), support: queue(1, 1, 8), transactions: queue(1, 1, 4) }, sla: {} } },
    "/api/admin/merchants": function (q) { var s = q.get("status"); var l = merchants.filter(function (m) { return (!s || m.status === s) && (q.get("over_sla") !== "1" || (m.status === "in_review" && m.sla && m.sla.breached)) }); return { merchants: l, total: l.length } },
    "/api/admin/listings": function () { return { listings: listings, total: listings.length, counts: { pending: 3, approved: 24, rejected: 2 } } },
    "/api/admin/payouts": function () { return { payouts: payouts, total: payouts.length } },
    "/api/admin/support": function () { return { requests: support, total: support.length } },
    "/api/admin/reviews": function () { return { reviews: reviews, total: reviews.length } },
    "/api/admin/audit": function (q) { var t = q.get("entity_type"), i = q.get("entity_id"); var l = audit.filter(function (a) { return (!t || a.entity_type === t) && (!i || a.entity_id === i) }); return { entries: l, total: l.length } },
    "/api/admin/auth-users": function () { return { users: users.map(function (u) { return { id: u.id, email: u.email, email_confirmed_at: u.email_confirmed_at, last_sign_in_at: u.last_login } }) } },
    "/api/admin/hub/products": function () { return { products: products } },
    "/api/admin/hub/vendors": function () { return { vendors: vendors } },
    "/api/admin/expert/profiles": function () { return { profiles: experts } },
    "/api/admin/expert/services": function () { return { services: [["s1", "x1", "Residence permit consultation", 3000, 60], ["s2", "x2", "Certified document translation", 1500, 30], ["s3", "x3", "Knotless braids", 4500, 180]].map(function (v) { var e = experts.filter(function (x) { return x.id === v[1] })[0]; return { id: v[0], profile_id: v[1], title: v[2], fixed_amount: v[3], fixed_currency: "RUB", hourly_rate: null, hourly_currency: null, pricing_type: "fixed", package_label: null, default_duration_minutes: v[4], upcoming_slots: 6, delivery_mode: "online", is_published: true, updated_at: iso(DAY), expert_profile: e } }) } },
    "/api/admin/kyc": function () { return { submissions: submissions.map(function (x) { return Object.assign({ full_name: x.user.first_name + " " + x.user.last_name, document_type: "utility_bill" }, x, { type: x.type === "address" ? "address" : "identity" }) }), secondReview: true, review: { k0: { checks: [{ key: "adult", result: "pass" }, { key: "name_match", result: "pass" }, { key: "duplicate", result: "review" }], firstApproved: true, firstByMe: false } } } },
    "/api/admin/marketplace-settings": function () { return { settings: { payout_hold_days: 2, min_payout: { RUB: 1000 } } } }
  }
  var methods = [["Sberbank business account", "bank_account", "manual", "RUB", true, "active"], ["SBP", "bank_account", "bitbanker", "RUB", false, "active"], ["USD account", "bank_account", "manual", "USD", true, "inactive"]].map(function (m, i) { return { id: "pm" + i, name: m[0], type: m[1], provider: m[2], currency: m[3], is_default: m[4], status: m[5], account_name: "Ciuna LLC", account_number: "40702810000000000000", bank_name: "Sberbank", reference_format: i === 0 ? "CT-{order}" : null, regions: null, created_at: iso(60 * DAY) } })
  var byId = function (list, id) { return list.filter(function (x) { return x.id === id })[0] || list[0] }
  // One record: the path's last part is the id.
  var records = [
    [/^\/api\/admin\/compliance\/alerts\/([^/]+)$/, function () { return { totals: { RUB: { amount: 128000, count: 9 } }, earlierAlerts: 1, kyc: [{ type: "identity", status: "approved" }, { type: "address", status: "in_review" }] } }],
    [/^\/api\/admin\/users\/([^/]+)$/, function (id) { return byId(users, id) }],
    [/^\/api\/admin\/expert\/profiles\/([^/]+)\/credentials$/, function () { return { credentials: [{ title: "Master of Laws", issuer: "University of Lagos", year: 2012 }], yearsExperience: 15, review: "pending", reason: null, reviewedAt: null } }],
    [/^\/api\/admin\/listings\/([^/]+)$/, function (id) { return { listing: byId(listings, id) } }],
    [/^\/api\/admin\/hub\/products\/([^/]+)$/, function (id) { return { product: Object.assign({ short_description: "Made fresh to order.", long_description: "Prepared in small batches.", form_schema: [], fulfillment_mode: "delivery", require_phone: true, main_category: "", gallery: [] }, byId(products, id)) } }],
    [/^\/api\/admin\/expert\/profiles\/([^/]+)$/, function (id) { return { profile: Object.assign({ bio: "Fifteen years of practice in Moscow.", specialty: "Residence permits", languages: ["en", "ru"], cities: ["Moscow"] }, byId(experts, id)) } }]
  ]
  var tables = { users: users, transactions: transactions, currencies: currencies, exchange_rates: rates.map(function (r) { return Object.assign({ from_currency_info: currencies.filter(function (c) { return c.code === r.from_currency })[0], to_currency_info: currencies.filter(function (c) { return c.code === r.to_currency })[0] }, r) }), kyc_submissions: submissions, hub_products: products, payment_methods: methods, system_settings: [{ key: "base_currency", value: "RUB" }] }

  var mocked = window.fetch.bind(window)
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : input.url
    var method = ((init && init.method) || (typeof input !== "string" && input.method) || "GET").toUpperCase()
    var u = new URL(url, location.href)
    if (method === "GET" || method === "HEAD") {
      var hit = null
      var record = records.filter(function (o) { return o[0].test(u.pathname) })[0]
      if (api[u.pathname]) hit = api[u.pathname](u.searchParams)
      else if (record) hit = record[1](record[0].exec(u.pathname)[1])
      else if (u.pathname.indexOf("/rest/v1/") === 0) {
        var rows = tables[u.pathname.slice(9)]
        if (rows) {
          var single = init && init.headers && JSON.stringify(Array.from(new Headers(init.headers))).indexOf("vnd.pgrst.object") >= 0
          hit = single ? rows[0] : rows
        }
      }
      if (hit) return Promise.resolve(new Response(method === "HEAD" ? null : JSON.stringify(hit), { status: 200, headers: { "Content-Type": "application/json", "Content-Range": "0-" + Math.max(0, (hit.length || 1) - 1) + "/" + (hit.length || 1) } }))
    }
    var found = method === "GET" && /^\/api\/admin\/merchants\/([^/]+)$/.exec(u.pathname)
    // One merchant: the mock's own record, with this merchant's name and dates laid over it.
    if (found) return mocked(input, init).then(function (res) {
      var read = res.json.bind(res) // the mock's own reader fills in whatever the page asks for
      res.json = function () { return read().then(function (body) { Object.assign(body.merchant, byId(merchants, found[1])); return body }) }
      return res
    })
    return mocked(input, init)
  }
})()
