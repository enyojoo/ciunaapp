import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { isMissingSchemaError } from "@/lib/safe-select"

export const RULE_FIELDS = {
  large_transfer: ["amount", "currency"],
  velocity: ["count", "hours"],
  new_account: ["amount", "currency", "days"],
  shared_recipient: ["count", "days"],
} as const
export type RuleKey = keyof typeof RULE_FIELDS
export const isRuleKey = (v: string): v is RuleKey => Object.prototype.hasOwnProperty.call(RULE_FIELDS, v)

const RANGE: Record<string, [number, number]> = { amount: [1, 1e9], count: [2, 1000], hours: [1, 24], days: [1, 90] }

/** Only the fields the rule reads, each inside a range the scan can handle. */
export function cleanRuleParams(key: RuleKey, input: Record<string, unknown>): Record<string, number | string> {
  const out: Record<string, number | string> = {}
  for (const field of RULE_FIELDS[key]) {
    if (field === "currency") {
      const c = String(input.currency || "").toUpperCase()
      assert(/^[A-Z]{3}$/.test(c), "CURRENCY_INVALID", 422)
      out.currency = c
      continue
    }
    const n = Number(input[field])
    const [min, max] = RANGE[field]!
    assert(Number.isFinite(n) && n >= min && n <= max && (field === "amount" || Number.isInteger(n)), "RULE_VALUE_INVALID", 422)
    out[field] = n
  }
  return out
}

export type AlertStatus = "open" | "escalated" | "cleared"
export type AlertAction = "escalate" | "clear"

/**
 * What an alert may become. An escalated case is closed by someone other than the person who escalated it; a super admin
 * may close their own, so a one-person team is never stuck.
 */
export function nextAlertStatus(alert: { status: AlertStatus; escalated_by: string | null }, action: AlertAction, admin: { id: string; role: string }): AlertStatus {
  assert(alert.status !== "cleared" && !(action === "escalate" && alert.status === "escalated"), "INVALID_TRANSITION", 409)
  if (action === "escalate") return "escalated"
  assert(alert.status !== "escalated" || alert.escalated_by !== admin.id || admin.role === "super_admin", "NEEDS_OTHER_REVIEWER", 409)
  return "cleared"
}

/** Raises new alerts. Quietly does nothing until office-controls.sql has run. */
export async function scanCompliance(): Promise<number | null> {
  const { data, error } = await createServerClient().rpc("compliance_scan")
  if (error && (error.code === "PGRST202" || isMissingSchemaError(error))) return null
  check(error)
  return Number(data) || 0
}
