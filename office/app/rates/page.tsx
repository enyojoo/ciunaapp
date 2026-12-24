"use client"

"use client"

import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { PageHeader } from "@/components/office/page-header"
import { RatesFeesTabs } from "@/components/finance/rates-fees-tabs"
import { OfficeRatesPanel } from "@/components/settings/office-rates-panel"
import { t } from "@/lib/i18n"

/** Currencies and exchange rates on their own page, so finance can reach them without the rest of Settings. */
export default function RatesPage() {
  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title={t("Rates and fees")} description={t("Currencies, exchange rates, fees and limits for transfers.")} />
        <RatesFeesTabs current="/rates" />
        <OfficeRatesPanel settingsBootComplete />
      </div>
    </OfficeDashboardLayout>
  )
}
