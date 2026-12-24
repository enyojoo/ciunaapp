"use client"

import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MerchantSearch, type MerchantHit } from "./finance-ui"
import { CATEGORIES, CURRENCIES, SERVICE_LINES, fapi, formatMoney } from "./finance-lib"
import { resolveFee } from "./resolve-fee"
import type { PlanRow, RuleRow } from "./fee-types"
import { t } from "@/lib/i18n"

const SOURCE: Record<string, string> = {
  merchant: "A rule for this merchant",
  plan: "The merchant's fee plan",
  category: "A category rule",
  service_line: "A service line rule",
  platform: "The platform default",
  none: "No rule applies, so no fee",
}

/** Client-side preview using the same resolution as the API. Uses active rules in force now. */
export function FeeCalculator({ rules, plans }: { rules: RuleRow[]; plans: PlanRow[] }) {
  const [kind, setKind] = useState<"commission" | "payout">("commission")
  const [merchant, setMerchant] = useState<MerchantHit | null>(null)
  const [planId, setPlanId] = useState<string | null>(null)
  const [line, setLine] = useState("food")
  const [category, setCategory] = useState("none")
  const [currency, setCurrency] = useState("RUB")
  const [amount, setAmount] = useState("1000")

  useEffect(() => {
    if (!merchant) { setPlanId(null); return }
    let stale = false
    fapi<{ merchant: { fee_plan_id?: string | null } }>(`/api/admin/merchants/${merchant.id}`).then((r) => {
      if (!stale && r.ok) setPlanId(r.data.merchant.fee_plan_id || null)
    })
    return () => { stale = true }
  }, [merchant])

  const amt = Number(amount)
  const result = useMemo(() => {
    if (!Number.isFinite(amt) || amt <= 0) return null
    const plan = planId ? plans.find((p) => p.id === planId && p.active) : null
    return resolveFee(
      rules,
      plan ? { id: plan.id, commission_percent: plan.commission_percent } : null,
      { kind, merchantId: merchant?.id || "", serviceLine: kind === "commission" ? line : null, category: kind === "commission" && category !== "none" ? category : null, currency },
      amt,
    )
  }, [rules, plans, planId, kind, merchant, line, category, currency, amt])

  const cats = CATEGORIES[line] || []
  const planName = planId ? plans.find((p) => p.id === planId)?.name : null

  return (
    <Card>
      <CardHeader><CardTitle className="text-base font-semibold">{t("Fee calculator")}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{t("Preview the fee an order or payout would get under the rules and plans in force now. Pick a merchant to include its rules and plan.")}</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label>{t("Fee type")}</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as "commission" | "payout")}>
              <SelectTrigger className="h-10" aria-label={t("Fee type")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="commission">{t("Commission on an order")}</SelectItem>
                <SelectItem value="payout">{t("Fee on a payout")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("Currency")}</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger className="h-10" aria-label={t("Currency")}><SelectValue /></SelectTrigger>
              <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="calc-amount">{kind === "commission" ? t("Item total") : t("Payout amount")}</Label>
            <Input id="calc-amount" inputMode="decimal" className="tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          {kind === "commission" && (
            <>
              <div className="space-y-1.5">
                <Label>{t("Service line")}</Label>
                <Select value={line} onValueChange={(v) => { setLine(v); setCategory("none") }}>
                  <SelectTrigger className="h-10" aria-label={t("Service line")}><SelectValue /></SelectTrigger>
                  <SelectContent>{SERVICE_LINES.map((l) => <SelectItem key={l.value} value={l.value}>{t(l.label)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("Category")}</Label>
                <Select value={category} onValueChange={setCategory} disabled={cats.length === 0}>
                  <SelectTrigger className="h-10" aria-label={t("Category")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("Any")}</SelectItem>
                    {cats.map((c) => <SelectItem key={c} value={c}>{t(c)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
          <div className="space-y-1.5 md:col-span-3">
            <Label>{t("Merchant (optional)")}</Label>
            <MerchantSearch value={merchant} onChange={setMerchant} />
            {merchant && <p className="text-xs text-muted-foreground">{t("Plan: {plan}", { plan: planName || t("none") })}</p>}
          </div>
        </div>

        <div className="rounded-md bg-neutral-surface px-4 py-3 text-sm" aria-live="polite">
          {!result ? <span className="text-muted-foreground">{t("Enter an amount above zero.")}</span> : (
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <span>{t("Fee")} <span className="text-lg font-semibold tabular-nums">{formatMoney(result.fee, currency)}</span></span>
              <span className="text-muted-foreground">{kind === "commission" ? t("Merchant net") : t("Net payable")} <span className="tabular-nums text-foreground">{formatMoney(Math.round((amt - result.fee) * 100) / 100, currency)}</span></span>
              <span className="text-muted-foreground">{t(SOURCE[result.source]!)}{result.percent !== null ? ` (${result.percent}%${result.fixed !== null ? ` + ${result.fixed}` : ""})` : result.fixed !== null ? ` (${t("{amount} fixed", { amount: result.fixed })})` : ""}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
