"use client"

import { PageHeader } from "@/components/office/page-header"
import { OfficeRatesPanel } from "@/components/settings/office-rates-panel"
import { t } from "@/lib/i18n"

/** Currencies and exchange rates on their own page, so finance can reach them without the rest of Settings. */
export default function RatesPage() {
  return (
    <>
      <div className="space-y-6">
        <PageHeader title={t("Rates and fees")} description={t("Currencies, exchange rates, fees and limits for transfers.")} />
        <OfficeRatesPanel settingsBootComplete />
      </div>
    </>
  )
}
