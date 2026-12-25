import test from "node:test"
import assert from "node:assert/strict"
import { hubServiceLineState } from "@ciuna/shared"
import { adminCan as can } from "../../lib/admin-roles"
import { cleanRuleParams, nextAlertStatus } from "../../lib/office/compliance"
import { firstApproval, kycChecks } from "../../lib/office/kyc-review"
import { cleanRegions, inRegion } from "../../lib/office/regions"
import { cleanRegionStates, cleanTranslations, uploadedIconPath } from "../../lib/office/service-lines"

const code = (c: string) => (e: any) => e?.code === c

test("an escalated case is closed by someone else, except by a super admin", () => {
  const open = { status: "open" as const, escalated_by: null }
  const mine = { status: "escalated" as const, escalated_by: "a" }
  assert.equal(nextAlertStatus(open, "clear", { id: "a", role: "compliance" }), "cleared")
  assert.equal(nextAlertStatus(open, "escalate", { id: "a", role: "compliance" }), "escalated")
  assert.throws(() => nextAlertStatus(mine, "clear", { id: "a", role: "compliance" }), code("NEEDS_OTHER_REVIEWER"))
  assert.equal(nextAlertStatus(mine, "clear", { id: "b", role: "compliance" }), "cleared")
  assert.equal(nextAlertStatus(mine, "clear", { id: "a", role: "super_admin" }), "cleared")
  assert.throws(() => nextAlertStatus(mine, "escalate", { id: "b", role: "compliance" }), code("INVALID_TRANSITION"))
  assert.throws(() => nextAlertStatus({ status: "cleared", escalated_by: null }, "clear", { id: "b", role: "super_admin" }), code("INVALID_TRANSITION"))
})

test("a rule keeps only its own fields, inside safe ranges", () => {
  assert.deepEqual(cleanRuleParams("large_transfer", { amount: "15000", currency: "rub", extra: 1 }), { amount: 15000, currency: "RUB" })
  assert.throws(() => cleanRuleParams("velocity", { count: 1, hours: 1 }), code("RULE_VALUE_INVALID"))
  assert.throws(() => cleanRuleParams("velocity", { count: 5.5, hours: 1 }), code("RULE_VALUE_INVALID"))
  assert.throws(() => cleanRuleParams("large_transfer", { amount: "", currency: "RUB" }), code("RULE_VALUE_INVALID"))
  assert.throws(() => cleanRuleParams("large_transfer", { amount: 5, currency: "R" }), code("CURRENCY_INVALID"))
})

test("only compliance and admins decide alerts", () => {
  for (const r of ["compliance", "admin", "super_admin"]) assert.equal(can(r as any, "compliance.manage"), true, r)
  for (const r of ["support", "finance", "ops"]) assert.equal(can(r as any, "compliance.manage"), false, r)
})

test("identity checks compare age, name and other accounts", () => {
  const now = new Date("2026-12-25")
  const me: any = { user_id: "u1", type: "identity", full_name: "Awa Ndiaye", date_of_birth: "2008-12-25" }
  const result = (s: any, name: string, others: any[] = []) => Object.fromEntries(kycChecks(s, name, others, now).map((c) => [c.key, c.result]))
  assert.deepEqual(result(me, "awa NDIAYE"), { adult: "pass", name_match: "pass", duplicate: "pass" })
  assert.equal(result({ ...me, date_of_birth: "2008-12-26" }, "Awa").adult, "review")
  assert.equal(result(me, "Awa Diop").name_match, "review")
  assert.equal(result({ ...me, full_name: "Ава Ндиай" }, "Awa Ndiaye").name_match, undefined)
  assert.equal(result(me, "Awa", [{ ...me, user_id: "u2", full_name: "Ndiaye Awa" }]).duplicate, "review")
  assert.deepEqual(kycChecks({ ...me, type: "address" }, "Awa", [], now), [])
})

test("a first approval counts only for the same file", () => {
  const s: any = { type: "identity", id_document_url: "a.jpg", address_document_url: null }
  assert.equal(firstApproval({ admin_id: "x", document: "a.jpg" }, s), "x")
  assert.equal(firstApproval({ admin_id: "x", document: "old.jpg" }, s), null)
  assert.equal(firstApproval(null, s), null)
})

test("regions and service wording are cleaned", () => {
  assert.equal(cleanRegions(null), null)
  assert.deepEqual(cleanRegions(["ru", "XX"]), ["RU"])
  assert.equal(inRegion(null, "RU"), true)
  assert.equal(inRegion([], "RU"), false)
  assert.deepEqual(cleanTranslations({ ru: { title: " Дом ", short_description: "" }, en: { title: "x" }, xx: { title: "y" }, fr: { title: "" } }), { ru: { title: "Дом" } })
  assert.deepEqual(cleanRegionStates({ RU: "live", XX: "live" }), {})
  assert.equal(hubServiceLineState({ is_enabled: false, coming_soon: true }, "RU", "RU"), "soon")
  assert.equal(hubServiceLineState({ is_enabled: true }, "KZ", "RU"), "off")
})

test("only icons uploaded for a service line can be deleted", () => {
  const kept = process.env.NEXT_PUBLIC_SUPABASE_URL
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.example.com"
  const base = "https://db.example.com/storage/v1/object/public/hub-assets/"
  assert.equal(uploadedIconPath(`${base}hub-service-lines/line_17.png`), "hub-service-lines/line_17.png")
  assert.equal(uploadedIconPath(`${base}hub-products/hub_17.png`), null)
  assert.equal(uploadedIconPath(`${base}hub-service-lines/../hub-products/hub_17.png`), null)
  assert.equal(uploadedIconPath("https://elsewhere.com/line_17.png"), null)
  if (kept === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
  else process.env.NEXT_PUBLIC_SUPABASE_URL = kept
})
