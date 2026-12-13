"use client"
import * as React from "react"
import { Button, Field, Input, PageHeader, Tabs, useToast } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { ApiError } from "@/lib/api"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink, StickyBar } from "@/components/money/ui"
import { downloadCsv } from "@/components/earnings/download"
import { validRange } from "@/components/earnings/logic"
import { monthRange, recentMonths } from "@/components/earnings/data"

type Period = "this" | "last" | "custom"

/** Export: choose the period, get the statement as a CSV file. */
export default function ExportPage() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const [months] = React.useState(() => recentMonths(2))
  const [period, setPeriod] = React.useState<Period>("this")
  const [custom, setCustom] = React.useState(() => monthRange(recentMonths(1)[0]))
  const [busy, setBusy] = React.useState(false)

  // The statement page links here with ?month=YYYY-MM for the month it was showing.
  React.useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("month")
    if (!m || !/^\d{4}-\d{2}$/.test(m)) return
    const [y, mo] = m.split("-").map(Number)
    if (y === months[0].year && mo - 1 === months[0].month) return
    if (y === months[1].year && mo - 1 === months[1].month) { setPeriod("last"); return }
    setPeriod("custom"); setCustom(monthRange({ year: y, month: mo - 1 }))
  }, [months])

  if (!merchant) return null
  if (!can("earnings")) return <SellerNoAccess pageTitle={t("earnings.export.title")} titleKey="earnings.noAccess.title" bodyKey="earnings.noAccess.body" />

  const range = period === "this" ? monthRange(months[0]) : period === "last" ? monthRange(months[1]) : custom
  const ok = validRange(range.from, range.to)

  async function go() {
    if (!ok) return
    setBusy(true)
    try { await downloadCsv(`/api/merchant/earnings/export?from=${range.from}&to=${range.to}`, `ciuna-statement-${range.from}-${range.to}.csv`) } catch (e) { toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader back={<BackLink href="/earnings/statement" label={t("action.back")} />} title={t("earnings.export.title")} />
      <div className="space-y-3.5 pb-20 md:pb-0">
        <Tabs<Period> value={period} onChange={setPeriod} items={[{ value: "this", label: t("earnings.export.thisMonth") }, { value: "last", label: t("earnings.export.lastMonth") }, { value: "custom", label: t("earnings.export.custom") }]} />
        {period === "custom" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("earnings.download.from")}><Input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></Field>
            <Field label={t("earnings.download.to")} error={custom.from && custom.to && !ok ? errText("DATE_INVALID") : null}><Input type="date" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></Field>
          </div>
        ) : null}
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("earnings.download.help")}</p>
        <StickyBar>
          <Button size="lg" className="flex-1 md:flex-none" onClick={go} busy={busy} disabled={!ok}>{t("earnings.export.go")}</Button>
        </StickyBar>
      </div>
    </>
  )
}
