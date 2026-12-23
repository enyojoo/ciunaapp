"use client"

import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { PageHeader } from "@/components/office/page-header"
import { OfficeRatesPanel } from "@/components/settings/office-rates-panel"

/** Currencies and exchange rates on their own page, so finance can reach them without the rest of Settings. */
export default function RatesPage() {
  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Rates" description="Currencies, exchange rates, fees and limits for transfers." />
        <OfficeRatesPanel settingsBootComplete />
      </div>
    </OfficeDashboardLayout>
  )
}
