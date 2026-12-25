"use client"

import { useEffect, useState } from "react"
import { PageHeader } from "@/components/office/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AlertsPanel } from "@/components/compliance/alerts-panel"
import { RulesPanel } from "@/components/compliance/rules-panel"
import { CustomerFiles } from "@/components/compliance/customer-files"
import { t } from "@/lib/i18n"

const TABS = ["alerts", "cases", "cleared", "rules", "files"]

/** Alerts raised by the rules, the cases they become, the rules themselves, and every customer's documents. */
export default function CompliancePage() {
  const [tab, setTab] = useState("alerts")
  const [counts, setCounts] = useState({ open: 0, escalated: 0 })
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tab")
    if (wanted && TABS.includes(wanted)) setTab(wanted)
  }, [])
  const change = (v: string) => {
    setTab(v)
    window.history.replaceState(null, "", v === "alerts" ? "/compliance" : `/compliance?tab=${v}`)
  }
  const n = (v: number) => (v ? ` ${v}` : "")
  return (
    <>
      <div className="space-y-4">
        <PageHeader title={t("Compliance")} description={t("Transfers the rules picked out, the cases they became, and customer documents.")} />
        <Tabs value={tab} onValueChange={change}>
          <TabsList aria-label={t("Compliance")}>
            <TabsTrigger value="alerts">{t("Alerts")}{n(counts.open)}</TabsTrigger>
            <TabsTrigger value="cases">{t("Cases")}{n(counts.escalated)}</TabsTrigger>
            <TabsTrigger value="cleared">{t("Cleared##alerts")}</TabsTrigger>
            <TabsTrigger value="rules">{t("Rules")}</TabsTrigger>
            <TabsTrigger value="files">{t("Customer files")}</TabsTrigger>
          </TabsList>
          <TabsContent value="alerts"><AlertsPanel key="open" status="open" onCounts={setCounts} /></TabsContent>
          <TabsContent value="cases"><AlertsPanel key="escalated" status="escalated" onCounts={setCounts} /></TabsContent>
          <TabsContent value="cleared"><AlertsPanel key="cleared" status="cleared" onCounts={setCounts} /></TabsContent>
          <TabsContent value="rules"><RulesPanel /></TabsContent>
          <TabsContent value="files"><CustomerFiles /></TabsContent>
        </Tabs>
      </div>
    </>
  )
}
