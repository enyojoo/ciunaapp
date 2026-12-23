/**
 * Extra Food or Mart requirements (kyb_line_requirements), added on top of the country/tier profile.
 * A rule only reaches stores that signed up after it was switched on and were never approved: nobody who is
 * already trading, or already filling in an application, is blocked by it.
 */
import { createServerClient } from "@/lib/supabase"
import { isMissingSchemaError } from "@/lib/safe-select"

export interface LineRule {
  country: string
  service_line: string
  tier: number
  requirements: { fields?: { key: string }[]; documents?: { kind: string }[] }
  active: boolean
  applies_from: string
}
type Subject = { id: string; type: string; country: string; approved_at?: string | null; office_managed?: boolean; created_at: string }

export function ruleApplies(rule: LineRule, merchant: Subject): boolean {
  if (!rule.active || merchant.type !== "store" || merchant.approved_at || merchant.office_managed) return false
  return new Date(merchant.created_at).getTime() >= new Date(rule.applies_from).getTime()
}

export function mergeRequirements<P extends { requirements?: any }>(profile: P, rule: LineRule): P {
  const merge = <T extends Record<string, any>>(base: T[], extra: T[], key: string) => [
    ...base.filter((b) => !extra.some((e) => e[key] === b[key])),
    ...extra,
  ]
  const req = profile.requirements || {}
  return {
    ...profile,
    requirements: {
      ...req,
      fields: merge((req.fields || []) as any[], (rule.requirements.fields || []) as any[], "key"),
      documents: merge((req.documents || []) as any[], (rule.requirements.documents || []) as any[], "kind"),
    },
  }
}

export async function withLineRequirements<P extends { requirements?: any } | null>(profile: P, merchant: Subject, tier: number): Promise<P> {
  if (!profile || merchant.type !== "store" || merchant.approved_at || merchant.office_managed) return profile
  const db = createServerClient()
  const vendor = await db.from("hub_vendors").select("service_line_slug").eq("merchant_id", merchant.id).maybeSingle()
  const line = (vendor.data as { service_line_slug?: string } | null)?.service_line_slug
  if (!line) return profile
  const { data, error } = await db.from("kyb_line_requirements").select("*").eq("service_line", line).eq("tier", tier).eq("active", true)
  if (error) {
    if (isMissingSchemaError(error)) return profile
    throw new Error(`line requirements lookup failed: ${error.message}`)
  }
  const rows = (data || []) as LineRule[]
  // the merchant's own country wins over the any-country rule
  const rule = rows.find((r) => r.country === merchant.country) ?? rows.find((r) => r.country === "*")
  return rule && ruleApplies(rule, merchant) ? (mergeRequirements(profile as any, rule) as P) : profile
}
