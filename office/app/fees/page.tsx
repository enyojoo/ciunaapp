"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Lock, Settings } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RatesFeesTabs } from "@/components/finance/rates-fees-tabs"
import { NoticeBanner } from "@/components/finance/finance-ui"
import { fapi } from "@/components/finance/finance-lib"
import { RulesTab } from "@/components/finance/rules-tab"
import { PlansTab } from "@/components/finance/plans-tab"
import { FeeCalculator } from "@/components/finance/fee-calculator"
import type { PlanRow, RuleRow } from "@/components/finance/fee-types"
import { t } from "@/lib/i18n"

export default function FeesPage() {
  const [rules, setRules] = useState<RuleRow[]>([])
  const [plans, setPlans] = useState<PlanRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const [forbidden, setForbidden] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [r, p] = await Promise.all([
      fapi<{ rules: RuleRow[] }>("/api/admin/fee-rules"),
      fapi<{ plans: PlanRow[] }>("/api/admin/fee-plans"),
    ])
    if (r.ok) setRules(r.data.rules)
    if (p.ok) setPlans(p.data.plans)
    if ((!r.ok && r.code === "FORBIDDEN") || (!p.ok && p.code === "FORBIDDEN")) setForbidden(true)
    else if (!r.ok) setError(r.error)
    else if (!p.ok) setError(p.error)
    else setError(null)
    setLoaded(true)
  }, [])
  useEffect(() => { load() }, [load])

  const say = (m: string) => { setNotice(m); setError(null) }
  const fail = (m: string | null) => { setError(m); if (m) setNotice(null) }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Rates and fees")}
          description={t("What Ciuna takes from seller orders and payouts.")}
          actions={
            <Button asChild variant="outline" className="h-10">
              <Link href="/fees/settings"><Settings className="mr-1.5 h-4 w-4" aria-hidden />{t("Marketplace money settings")}</Link>
            </Button>
          }
        />

        <RatesFeesTabs current="/fees" />

        {forbidden ? (
          <div className="rounded-lg border bg-card" role="alert">
            <EmptyState icon={Lock} title={t("Super admin only")} hint={t("Fee rules can only be viewed and changed by a super admin. Your role doesn't have access.")} />
          </div>
        ) : (
          <>
            <NoticeBanner message={notice} />
            {error && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
                <span>{error}</span>
                <Button variant="outline" className="h-9" onClick={() => { void load() }}>{t("Retry")}</Button>
              </div>
            )}
            {!loaded ? (
              <div className="space-y-4" aria-busy="true" aria-label={t("Loading fees")}>
                <Skeleton className="h-10 w-72" />
                <Skeleton className="h-64 w-full" />
              </div>
            ) : (
              <>
                <Tabs defaultValue="commission">
                  <div className="max-w-full overflow-x-auto"><TabsList>
                    <TabsTrigger value="commission">{t("Commission rules")}</TabsTrigger>
                    <TabsTrigger value="payout">{t("Payout fees")}</TabsTrigger>
                    <TabsTrigger value="plans">{t("Plans")}</TabsTrigger>
                  </TabsList></div>
                  <TabsContent value="commission" className="mt-6">
                    <RulesTab kind="commission" rules={rules} onChanged={load} onError={fail} onNotice={say} />
                  </TabsContent>
                  <TabsContent value="payout" className="mt-6">
                    <RulesTab kind="payout" rules={rules} onChanged={load} onError={fail} onNotice={say} />
                  </TabsContent>
                  <TabsContent value="plans" className="mt-6">
                    <PlansTab plans={plans} onChanged={load} onError={fail} onNotice={say} />
                  </TabsContent>
                </Tabs>
                <FeeCalculator rules={rules} plans={plans} />
              </>
            )}
          </>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
