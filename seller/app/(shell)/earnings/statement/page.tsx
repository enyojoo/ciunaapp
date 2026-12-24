"use client"
import * as React from "react"
import { useRouter } from "next/navigation"
import { Upload } from "@ciuna/ui-web"
import { Amount, Banner, Button, PageHeader, Skeleton } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink, Group, ListRow, StickyBar } from "@/components/money/ui"
import { groupBalances, type Balance } from "@/components/earnings/logic"
import { useMonthName } from "@/components/earnings/format"
import { inMonth, monthKey, payoutCounts, payoutDate, recentMonths, summarize, useMonthItems, type Payout } from "@/components/earnings/data"

/** Statement: the period summary that adds up (orders, fees, adjustments, net), what was paid out and what is available now. */
export default function StatementPage() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const router = useRouter()
  const monthName = useMonthName()
  const months = React.useMemo(() => recentMonths(12), [])
  const [idx, setIdx] = React.useState(0)
  const month = months[idx]
  const earnings = useQuery<{ balances: Balance[] }>(can("earnings") ? "earnings" : null, () => api("/api/merchant/earnings"), { refreshMs: 60_000 })
  const payouts = useQuery<{ payouts: Payout[] }>(can("earnings") && can("payouts") ? "payouts" : null, () => api("/api/merchant/payouts"))
  const { items, error } = useMonthItems(month, can("earnings"))
  if (!merchant) return null
  if (!can("earnings")) return <SellerNoAccess pageTitle={t("earnings.statement")} titleKey="earnings.noAccess.title" bodyKey="earnings.noAccess.body" />

  const balances = groupBalances(earnings.data?.balances)
  const currency = balances[0]?.currency ?? merchant.default_currency
  const sum = items ? summarize(items, currency) : null
  const paid = payouts.data ? payouts.data.payouts.filter((p) => p.status === "paid" && p.currency === currency && inMonth(payoutDate(p), month)).reduce((s, p) => s + p.amount, 0) : null
  const available = balances[0]?.available

  const picker = (
    <label className="relative inline-flex print:hidden">
      <span className="sr-only">{t("earnings.statement.period")}</span>
      <select value={idx} onChange={(e) => setIdx(Number(e.target.value))} className="h-9 appearance-none rounded-full bg-ink pl-3.5 pr-4 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        {months.map((m, i) => <option key={monthKey(m)} value={i}>{monthName(m.year, m.month)}</option>)}
      </select>
    </label>
  )

  return (
    <>
      <PageHeader back={<BackLink href="/earnings" label={t("action.back")} />} title={t("earnings.statement")} action={picker} />
      <p className="hidden pb-3 text-base font-semibold print:block">{merchant.display_name} · {monthName(month.year, month.month)}</p>
      <div className="space-y-3.5 pb-20 md:pb-0">
        {error ? <Banner tone="destructive" title={errText(error)} /> : null}
        {!items && !error ? <Skeleton className="h-72 rounded-[20px]" /> : null}
        {sum ? (
          <Group>
            <ListRow title={t("earnings.statement.orders", { count: sum.count })} value={<Amount value={sum.orders} currency={currency} />} />
            <ListRow title={t("earnings.statement.fees")} value={<Amount value={-sum.fees} currency={currency} />} />
            <ListRow title={t("earnings.statement.adjustments")} value={<Amount value={-sum.refunds} currency={currency} />} />
            <ListRow title={t("earnings.statement.net")} value={<Amount value={sum.net} currency={currency} />} />
            {can("payouts") && paid !== null ? <ListRow title={t("earnings.paidOut")} value={<Amount value={-paid} currency={currency} />} /> : null}
            {available !== undefined ? <ListRow title={t("earnings.statement.availableNow")} value={<Amount value={available} currency={currency} />} /> : null}
          </Group>
        ) : null}
        <div className="print:hidden"><StickyBar>
          <Button size="lg" variant="secondary" className="flex-1 md:flex-none" onClick={() => router.push(`/earnings/export?month=${monthKey(month)}`)}><Upload aria-hidden />{t("earnings.export.cta")}</Button>
          {/* The browser's print dialog saves the statement as a PDF. */}
          <Button size="lg" variant="secondary" className="flex-1 md:flex-none" disabled={!sum} onClick={() => window.print()}>{t("earnings.statement.pdf")}</Button>
        </StickyBar></div>
      </div>
    </>
  )
}
