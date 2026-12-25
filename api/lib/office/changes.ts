/**
 * Every Office write to rates, currencies, fees, limits and receiving bank details goes through `submitChange`:
 * validated, audited with the old and new value, and, when the maker-checker setting is on, held until a second
 * person with the same permission approves it. The setting is off unless a super admin switches it on.
 */
import { bankSendRange } from "@ciuna/shared"
import { createServerClient } from "@/lib/supabase"
import { MerchantError, assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { isMissingSchemaError } from "@/lib/safe-select"
import type { AdminPermission } from "@/lib/admin-roles"
import { cleanRegions } from "@/lib/office/regions"

export const MAKER_CHECKER_KEY = "maker_checker"

type Row = Record<string, any>
export interface Applied {
  result: Row
  entityId?: string | null
  before?: unknown
  after?: unknown
}
interface Operation {
  permission: AdminPermission
  entityType: string
  /** Audit action written when the change takes effect. */
  action: string | ((p: Row) => string)
  validate: (input: Row) => { payload: Row; summary: string }
  apply: (db: any, payload: Row, actorId: string) => Promise<Applied>
}

const now = () => new Date().toISOString()
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CODE = /^[A-Z0-9]{2,10}$/

const code = (v: unknown) => {
  const c = String(v ?? "").trim().toUpperCase()
  assert(CODE.test(c), "CURRENCY_INVALID", 422)
  return c
}
const amount = (v: unknown, errorCode = "AMOUNT_INVALID"): number | null => {
  if (v === null || v === undefined || v === "") return null
  const n = Number(v)
  assert(Number.isFinite(n) && n >= 0 && n < 1e15, errorCode, 422)
  return n
}
const uuid = (v: unknown) => {
  const s = String(v ?? "")
  assert(UUID.test(s), "NOT_FOUND", 404)
  return s
}
const text = (v: unknown, max: number) => (v === null || v === undefined || v === "" ? null : String(v).slice(0, max))

async function one(db: any, table: string, id: string, notFound: string): Promise<Row> {
  const { data, error } = await db.from(table).select("*").eq("id", id).maybeSingle()
  check(error)
  assert(data, notFound, 404)
  return data
}

/* ---------- exchange rates ---------- */

const RATE_AMOUNTS = ["fee_amount", "min_amount", "max_amount", "bank_receive_min", "bank_receive_max", "cash_receive_min", "cash_receive_max", "logistics_fee_amount"]

function rateRow(input: Row): Row {
  const row: Row = { from_currency: code(input.from_currency), to_currency: code(input.to_currency) }
  const rate = Number(input.rate)
  assert(Number.isFinite(rate) && rate > 0, "RATE_INVALID", 422)
  row.rate = rate
  for (const k of RATE_AMOUNTS) if (input[k] !== undefined) row[k] = amount(input[k])
  for (const k of ["fee_type", "logistics_fee_type"]) {
    if (input[k] === undefined) continue
    assert(["free", "fixed", "percentage"].includes(input[k]), "FEE_TYPE_INVALID", 422)
    row[k] = input[k]
  }
  if (input.status !== undefined) {
    assert(["active", "inactive"].includes(input.status), "STATUS_INVALID", 422)
    row.status = input.status
  }
  if (input.metadata != null) row.metadata = input.metadata
  return row
}

/* ---------- currencies ---------- */

function currencyFields(input: Row): Row {
  const row: Row = {}
  if (input.name !== undefined) row.name = text(input.name, 80)
  if (input.symbol !== undefined) row.symbol = text(input.symbol, 10)
  if (input.flag_svg !== undefined) row.flag_svg = text(input.flag_svg, 20_000)
  if (input.status !== undefined) {
    assert(["active", "inactive"].includes(input.status), "STATUS_INVALID", 422)
    row.status = input.status
  }
  for (const k of ["can_send", "can_receive", "is_active", "mobile_money_payouts"]) if (input[k] !== undefined) row[k] = Boolean(input[k])
  if (input.receive_completion_timer_seconds !== undefined) row.receive_completion_timer_seconds = amount(input.receive_completion_timer_seconds)
  return row
}

/* ---------- receiving payment methods (where customer money goes) ---------- */

const PM_TEXT: Record<string, number> = {
  name: 120, account_name: 200, account_number: 80, bank_name: 200, routing_number: 40, sort_code: 40, iban: 60, swift_bic: 40,
  qr_code_data: 2000, crypto_asset: 40, crypto_network: 40, wallet_address: 200, instructions: 4000, provider: 40, type: 40, reference_format: 60,
}

function paymentMethodFields(input: Row): Row {
  const row: Row = {}
  for (const [k, max] of Object.entries(PM_TEXT)) if (input[k] !== undefined) row[k] = text(input[k], max)
  if (input.currency !== undefined) row.currency = code(input.currency)
  if (row.reference_format) assert(String(row.reference_format).includes("{order}"), "REFERENCE_FORMAT_INVALID", 422)
  if (input.regions !== undefined) row.regions = cleanRegions(input.regions)
  if (input.is_default !== undefined) row.is_default = Boolean(input.is_default)
  if (input.status !== undefined) {
    assert(["active", "inactive"].includes(input.status), "STATUS_INVALID", 422)
    row.status = input.status
  }
  if (input.completion_timer_seconds !== undefined) row.completion_timer_seconds = amount(input.completion_timer_seconds)
  for (const k of ["name", "type"]) if (k in row) assert(row[k], "PAYMENT_METHOD_INVALID", 422)
  return row
}

async function clearOtherDefaults(db: any, currency: string, keepId?: string) {
  let q = db.from("payment_methods").update({ is_default: false }).eq("currency", currency)
  if (keepId) q = q.neq("id", keepId)
  check((await q).error)
}

/* ---------- operations ---------- */

export const OPERATIONS = {
  "exchange_rates.upsert": {
    permission: "rates.manage", entityType: "exchange_rates", action: "exchange_rates.updated",
    validate: (input) => {
      assert(Array.isArray(input.rates) && input.rates.length > 0 && input.rates.length <= 500, "RATES_REQUIRED", 422)
      const rates = (input.rates as Row[]).map(rateRow)
      return { payload: { rates }, summary: `Rates: ${rates.slice(0, 5).map((r) => `${r.from_currency}>${r.to_currency}=${r.rate}`).join(", ")}${rates.length > 5 ? ` and ${rates.length - 5} more` : ""}` }
    },
    apply: async (db, p) => {
      const rates = p.rates as Row[]
      const prior = await db.from("exchange_rates").select("from_currency,to_currency,rate,fee_type,fee_amount,status").in("from_currency", [...new Set(rates.map((r) => r.from_currency))])
      check(prior.error)
      const wanted = new Set(rates.map((r) => `${r.from_currency}>${r.to_currency}`))
      // Rows are written in groups with the same columns: a mixed batch would null the columns some rows leave out.
      const groups = new Map<string, Row[]>()
      for (const r of rates) {
        const row = { ...r, updated_at: now() }
        const k = Object.keys(row).sort().join()
        groups.set(k, [...(groups.get(k) || []), row])
      }
      const written: Row[] = []
      for (const rows of groups.values()) {
        const { data, error } = await db.from("exchange_rates").upsert(rows, { onConflict: "from_currency,to_currency" }).select("*")
        check(error)
        written.push(...((data || []) as Row[]))
      }
      return { result: { success: true, rates: written }, before: ((prior.data || []) as Row[]).filter((r) => wanted.has(`${r.from_currency}>${r.to_currency}`)).slice(0, 100), after: rates.slice(0, 100) }
    },
  },
  "currency.create": {
    permission: "rates.manage", entityType: "currency", action: "currency.created",
    validate: (input) => {
      const row = { ...currencyFields(input), code: code(input.code) }
      assert((row as Row).name && (row as Row).symbol, "CURRENCY_INVALID", 422)
      return { payload: { row }, summary: `Add currency ${row.code}` }
    },
    apply: async (db, p) => {
      const { data, error } = await db.from("currencies").insert(p.row).select("*").single()
      check(error)
      return { result: { currency: data }, entityId: data.id, after: data }
    },
  },
  "currency.update": {
    permission: "rates.manage", entityType: "currency", action: "currency.updated",
    validate: (input) => {
      const patch = currencyFields(input)
      assert(Object.keys(patch).length > 0, "NOTHING_TO_UPDATE", 422)
      return { payload: { id: uuid(input.id), patch }, summary: `Change currency ${input.id}: ${Object.keys(patch).join(", ")}` }
    },
    apply: async (db, p) => {
      const before = await one(db, "currencies", p.id, "CURRENCY_NOT_FOUND")
      const { data, error } = await db.from("currencies").update({ ...p.patch, updated_at: now() }).eq("id", p.id).select("*").single()
      check(error)
      return { result: { currency: data }, entityId: p.id, before, after: data }
    },
  },
  "currency.delete": {
    permission: "rates.manage", entityType: "currency", action: "currency.deleted",
    validate: (input) => {
      if (input.code) return { payload: { code: code(input.code) }, summary: `Delete currency ${code(input.code)} and its rates` }
      return { payload: { id: uuid(input.id) }, summary: `Delete currency ${input.id} and its rates` }
    },
    apply: async (db, p) => {
      const found = await db.from("currencies").select("*").eq(p.code ? "code" : "id", p.code ?? p.id).maybeSingle()
      check(found.error)
      assert(found.data, "CURRENCY_NOT_FOUND", 404)
      const c = found.data as Row
      check((await db.from("exchange_rates").delete().or(`from_currency.eq.${code(c.code)},to_currency.eq.${code(c.code)}`)).error)
      check((await db.from("currencies").delete().eq("id", c.id)).error)
      return { result: { success: true }, entityId: c.id, before: c }
    },
  },
  "payment_method.create": {
    permission: "rates.manage", entityType: "payment_method", action: "payment_method.created",
    validate: (input) => {
      const row = paymentMethodFields(input)
      assert(row.currency && row.name && row.type, "PAYMENT_METHOD_INVALID", 422)
      row.provider ||= "manual"
      row.status ||= "active"
      return { payload: { row }, summary: `Add ${row.currency} payment method "${row.name}"${row.account_number ? ` (account ${row.account_number})` : ""}` }
    },
    apply: async (db, p) => {
      if (p.row.is_default) await clearOtherDefaults(db, p.row.currency)
      const { data, error } = await db.from("payment_methods").insert(p.row).select("*").single()
      check(error)
      return { result: { paymentMethod: data }, entityId: data.id, after: data }
    },
  },
  "payment_method.update": {
    permission: "rates.manage", entityType: "payment_method", action: "payment_method.updated",
    validate: (input) => {
      const patch = paymentMethodFields(input)
      assert(Object.keys(patch).length > 0, "NOTHING_TO_UPDATE", 422)
      return { payload: { id: uuid(input.id), patch }, summary: `Change payment method ${input.id}: ${Object.keys(patch).join(", ")}` }
    },
    apply: async (db, p) => {
      const before = await one(db, "payment_methods", p.id, "PAYMENT_METHOD_NOT_FOUND")
      if (p.patch.is_default) await clearOtherDefaults(db, p.patch.currency ?? before.currency, p.id)
      const { data, error } = await db.from("payment_methods").update({ ...p.patch, updated_at: now() }).eq("id", p.id).select("*").single()
      check(error)
      return { result: { paymentMethod: data }, entityId: p.id, before, after: data }
    },
  },
  "payment_method.delete": {
    permission: "rates.manage", entityType: "payment_method", action: "payment_method.deleted",
    validate: (input) => ({ payload: { id: uuid(input.id) }, summary: `Delete payment method ${input.id}` }),
    apply: async (db, p) => {
      const before = await one(db, "payment_methods", p.id, "PAYMENT_METHOD_NOT_FOUND")
      const { error } = await db.from("payment_methods").delete().eq("id", p.id)
      // Methods that orders already point at cannot be deleted; switch them off instead.
      if (error?.code === "23503") throw new MerchantError("PAYMENT_METHOD_IN_USE", 409)
      check(error)
      return { result: { ok: true }, entityId: p.id, before }
    },
  },
  "fee_rule.save": {
    permission: "fees.manage", entityType: "fee_rule", action: (p) => (p.id ? "fee_rule.updated" : "fee_rule.created"),
    validate: (b) => {
      const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v))
      assert(["commission", "payout"].includes(b.kind), "KIND_INVALID")
      assert(["platform", "service_line", "category", "merchant"].includes(b.scope), "SCOPE_INVALID")
      const row: Row = {
        kind: b.kind, scope: b.scope,
        service_line: b.scope === "platform" || b.scope === "merchant" ? null : b.service_line || null,
        category: b.scope === "category" ? b.category || null : null,
        merchant_id: b.scope === "merchant" ? b.merchant_id || null : null,
        percent: num(b.percent), fixed_amount: num(b.fixed_amount), currency: b.currency ? String(b.currency).toUpperCase() : null,
        min_fee: num(b.min_fee), max_fee: num(b.max_fee), waive_above: num(b.waive_above),
        active: b.active !== false, starts_at: b.starts_at || null, ends_at: b.ends_at || null, note: b.note ? String(b.note).slice(0, 300) : null,
      }
      assert(row.percent !== null || row.fixed_amount !== null, "FEE_VALUE_REQUIRED")
      if (row.scope === "service_line" || row.scope === "category") assert(row.service_line, "SERVICE_LINE_REQUIRED")
      if (row.scope === "category") assert(row.category, "CATEGORY_REQUIRED")
      if (row.scope === "merchant") assert(row.merchant_id, "MERCHANT_REQUIRED")
      if (row.fixed_amount !== null) assert(row.currency, "CURRENCY_REQUIRED")
      return { payload: { id: b.id || null, row }, summary: `${b.id ? "Change" : "Add"} ${row.kind} fee (${row.scope}): ${row.percent !== null ? row.percent + "%" : `${row.fixed_amount} ${row.currency}`}` }
    },
    apply: async (db, p, actorId) => {
      const before = p.id ? await one(db, "fee_rules", p.id, "FEE_RULE_NOT_FOUND") : null
      const res = p.id ? await db.from("fee_rules").update(p.row).eq("id", p.id).select("*").single() : await db.from("fee_rules").insert({ ...p.row, created_by: actorId }).select("*").single()
      if (res.error?.code === "23514") assert(false, "FEE_RULE_INVALID")
      check(res.error)
      return { result: { rule: res.data }, entityId: res.data!.id, before, after: p.row }
    },
  },
  "fee_rule.delete": {
    permission: "fees.manage", entityType: "fee_rule", action: "fee_rule.deleted",
    validate: (b) => ({ payload: { id: String(b.id) }, summary: `Delete fee rule ${b.id}` }),
    apply: async (db, p) => {
      const before = await db.from("fee_rules").select("*").eq("id", p.id).maybeSingle()
      check((await db.from("fee_rules").delete().eq("id", p.id)).error)
      return { result: { ok: true }, entityId: p.id, before: before.data ?? null }
    },
  },
  "fee_plan.save": {
    permission: "fees.manage", entityType: "fee_plan", action: (p) => (p.id ? "fee_plan.updated" : "fee_plan.created"),
    validate: (b) => {
      const name = String(b.name || "").trim().slice(0, 60)
      assert(name.length >= 2, "NAME_REQUIRED")
      const pct = b.commission_percent === null || b.commission_percent === "" || b.commission_percent === undefined ? null : Number(b.commission_percent)
      assert(pct === null || (Number.isFinite(pct) && pct >= 0 && pct <= 100), "PERCENT_INVALID")
      const fee = Number(b.monthly_fee ?? 0)
      assert(Number.isFinite(fee) && fee >= 0, "FEE_INVALID")
      const row = { name, monthly_fee: fee, currency: String(b.currency || "RUB").toUpperCase(), commission_percent: pct, perks: b.perks && typeof b.perks === "object" ? b.perks : {}, active: b.active !== false }
      return { payload: { id: b.id || null, row }, summary: `${b.id ? "Change" : "Add"} fee plan "${name}"${pct === null ? "" : `: ${pct}%`}` }
    },
    apply: async (db, p) => {
      const before = p.id ? await one(db, "fee_plans", p.id, "FEE_PLAN_NOT_FOUND") : null
      const res = p.id ? await db.from("fee_plans").update(p.row).eq("id", p.id).select("*").single() : await db.from("fee_plans").insert(p.row).select("*").single()
      if (res.error?.code === "23505") assert(false, "NAME_TAKEN", 409)
      check(res.error)
      return { result: { plan: res.data }, entityId: res.data!.id, before, after: p.row }
    },
  },
  "merchant.fee_plan": {
    permission: "fees.manage", entityType: "merchant", action: "merchant.fee_plan_changed",
    validate: (b) => ({ payload: { merchantId: String(b.merchantId), fee_plan_id: b.fee_plan_id ? String(b.fee_plan_id) : null }, summary: `Set fee plan of merchant ${b.merchantId} to ${b.fee_plan_id || "none"}` }),
    apply: async (db, p) => {
      const before = await db.from("merchants").select("fee_plan_id").eq("id", p.merchantId).maybeSingle()
      check((await db.from("merchants").update({ fee_plan_id: p.fee_plan_id, updated_at: now() }).eq("id", p.merchantId)).error)
      return { result: { ok: true }, entityId: p.merchantId, before: before.data ?? null, after: { fee_plan_id: p.fee_plan_id } }
    },
  },
  "marketplace_settings.update": {
    permission: "fees.manage", entityType: "marketplace_settings", action: "marketplace_settings.updated",
    validate: (b) => {
      const updates: Array<{ key: string; value: unknown }> = []
      if ("payout_hold_days" in b) {
        const d = Number(b.payout_hold_days)
        assert(Number.isInteger(d) && d >= 0 && d <= 60, "HOLD_DAYS_INVALID")
        updates.push({ key: "payout_hold_days", value: d })
      }
      if ("min_payout" in b) {
        const m = b.min_payout
        assert(m && typeof m === "object" && Object.entries(m).every(([c, v]) => /^[A-Z]{3}$/.test(c) && Number.isFinite(Number(v)) && Number(v) >= 0), "MIN_PAYOUT_INVALID")
        updates.push({ key: "min_payout", value: Object.fromEntries(Object.entries(m).map(([c, v]) => [c, Number(v)])) })
      }
      assert(updates.length > 0, "NOTHING_TO_UPDATE")
      return { payload: { updates }, summary: `Money settings: ${updates.map((u) => `${u.key}=${JSON.stringify(u.value)}`).join(", ")}` }
    },
    apply: async (db, p) => {
      const before = await db.from("marketplace_settings").select("key,value").in("key", p.updates.map((u: Row) => u.key))
      check((await db.from("marketplace_settings").upsert(p.updates.map((u: Row) => ({ ...u, updated_at: now() })))).error)
      return { result: { ok: true }, before: before.data ?? null, after: p.updates }
    },
  },
  "send_limit.set": {
    permission: "settings.manage", entityType: "send_limit", action: (p) => (p.remove ? "send_limit.removed" : "send_limit.set"),
    validate: (b) => {
      const level = Number(b.level)
      assert(Number.isInteger(level) && level >= 1 && level <= 3, "LIMIT_LEVEL_INVALID")
      if (b.remove === true) return { payload: { level, remove: true }, summary: `Remove send limit for level ${level}` }
      const currency = String(b.currency || "").toUpperCase()
      const monthly = Number(b.monthlyAmount)
      const daily = b.dailyAmount == null || b.dailyAmount === "" ? null : Number(b.dailyAmount)
      const min = b.minPerTransfer == null || b.minPerTransfer === "" ? null : Number(b.minPerTransfer)
      const max = b.maxPerTransfer == null || b.maxPerTransfer === "" ? null : Number(b.maxPerTransfer)
      assert(/^[A-Z]{3}$/.test(currency), "LIMIT_CURRENCY_INVALID")
      assert(Number.isFinite(monthly) && monthly > 0 && monthly < 1e12, "LIMIT_AMOUNT_INVALID")
      assert(daily == null || (Number.isFinite(daily) && daily > 0 && daily <= monthly), "LIMIT_AMOUNT_INVALID")
      assert(min == null || (Number.isFinite(min) && min >= 0), "LIMIT_AMOUNT_INVALID")
      assert(max == null || (Number.isFinite(max) && max > 0 && (min == null || max >= min)), "LIMIT_AMOUNT_INVALID")
      const bank = bankSendRange(currency)
      const inBank = (v: number | null) => v == null || ((bank.min == null || v >= bank.min) && (bank.max == null || v <= bank.max))
      assert(inBank(min) && inBank(max), "LIMIT_OUTSIDE_BANK")
      const row = { level, currency, monthly_amount: monthly, daily_amount: daily, min_per_transfer: min, max_per_transfer: max }
      return { payload: { level, row }, summary: `Send limit level ${level}: ${monthly} ${currency} a month${daily ? `, ${daily} a day` : ""}` }
    },
    apply: async (db, p, actorId) => {
      const before = await db.from("send_limits").select("*").eq("level", p.level).maybeSingle()
      if (p.remove) check((await db.from("send_limits").delete().eq("level", p.level)).error)
      else check((await db.from("send_limits").upsert({ ...p.row, updated_by: actorId, updated_at: now() }, { onConflict: "level" })).error)
      return { result: { ok: true }, entityId: String(p.level), before: before.data ?? null, after: p.row ?? null }
    },
  },
} satisfies Record<string, Operation>

export type ChangeKind = keyof typeof OPERATIONS

/** Is the second-approval setting on? A database without the settings table means off; any other fault blocks the change. */
export async function makerCheckerEnabled(db: any = createServerClient()): Promise<boolean> {
  const { data, error } = await db.from("marketplace_settings").select("value").eq("key", MAKER_CHECKER_KEY).maybeSingle()
  if (error) {
    if (isMissingSchemaError(error)) return false
    check(error)
  }
  return (data as any)?.value?.enabled === true
}

export interface Actor {
  id: string
  role: string
}

export async function applyChange(kind: ChangeKind, payload: Row, actor: Actor, extra: Row = {}): Promise<Row> {
  const op = OPERATIONS[kind] as Operation
  const done = await op.apply(createServerClient(), payload, actor.id)
  await audit({
    actorKind: "admin", actorId: actor.id, actorRole: actor.role,
    merchantId: payload.merchantId ?? payload.row?.merchant_id ?? null,
    action: typeof op.action === "function" ? op.action(payload) : op.action,
    entityType: op.entityType, entityId: done.entityId ?? null,
    details: { before: done.before ?? null, after: done.after ?? null, ...extra },
  })
  return done.result
}

/** Apply now, or park it for a second person. Parked changes answer { pendingApproval: true, requestId }. */
export async function submitChange(admin: Actor, kind: ChangeKind, input: Row): Promise<Row> {
  const op = OPERATIONS[kind] as Operation
  const { payload, summary } = op.validate(input)
  const db = createServerClient()
  if (!(await makerCheckerEnabled(db))) return applyChange(kind, payload, admin)
  const { data, error } = await db.from("office_change_requests").insert({ kind, permission: op.permission, payload, summary, requested_by: admin.id }).select("id").single()
  check(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "change.requested", entityType: "office_change_request", entityId: data!.id, details: { kind, summary } })
  return { pendingApproval: true, requestId: data!.id }
}
