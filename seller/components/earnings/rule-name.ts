import type { EarningItem } from "./data"

const LINE_KEY: Record<string, string> = { food: "earnings.rule.food", mart: "earnings.rule.mart", experts: "earnings.rule.experts" }
type Tr = (k: string, v?: Record<string, string | number>) => string

/** "Food 8%", "Expert services 12%", or "Fixed fee"; null when the API sent no rule. */
export function ruleName(i: EarningItem, t: Tr): string | null {
  const r = i.fee_rule
  if (!r) return null
  if (typeof r === "string") return r
  const line = r.line && LINE_KEY[r.line] ? t(LINE_KEY[r.line]) : t("earnings.rule.generic")
  if (r.percent !== null && r.percent !== undefined) return t("earnings.rule.percent", { line, percent: Number(r.percent) })
  if (r.fixed !== null && r.fixed !== undefined) return t("earnings.rule.fixed", { line })
  return null
}
