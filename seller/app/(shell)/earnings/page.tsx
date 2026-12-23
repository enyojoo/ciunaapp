"use client"
import * as React from "react"
import { Banknote, Receipt, Wallet } from "@ciuna/ui-web"
import { Amount, Banner, Button, EmptyState, PageHeader, Skeleton } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { Group, Hero, ListRow, Stat } from "@/components/money/ui"
import { groupBalances, type Balance } from "@/components/earnings/logic"
import { Activity } from "@/components/earnings/statement"
import { WithdrawSheet } from "@/components/earnings/withdraw-sheet"
import { monthKey, summarize, useMonthItems, type Payout } from "@/components/earnings/data"

interface Earnings { balances: Balance[]; minPayout: Record<string, number>; holdDays: number }

export default function EarningsPage() {
  return <React.Suspense fallback={null}><EarningsContent /></React.Suspense>
}

function EarningsContent() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const earnings = useQuery<Earnings>(can("earnings") ? "earnings" : null, () => api("/api/merchant/earnings"), { refreshMs: 60_000 })
  const payouts = useQuery<{ payouts: Payout[] }>(can("earnings") && can("payouts") ? "payouts" : null, () => api("/api/merchant/payouts"), { refreshMs: 60_000 })
  const [withdrawing, setWithdrawing] = React.useState(false)
  const [activityKey, setActivityKey] = React.useState(0)
  const now = React.useMemo(() => new Date(), [])
  const month = React.useMemo(() => ({ year: now.getFullYear(), month: now.getMonth() }), [now])
  const monthItems = useMonthItems(month, can("earnings"))
  if (!merchant) return null
  if (!can("earnings")) return (
    <SellerNoAccess pageTitle={t("earnings.title")} titleKey="earnings.noAccess.title" bodyKey="earnings.noAccess.body" />
  )

  const balances = groupBalances(earnings.data?.balances)
  const main = balances[0]
  const others = balances.slice(1)
  const canWithdraw = can("payouts") && balances.some((b) => b.available > 0)
  const sum = main && monthItems.items ? summarize(monthItems.items, main.currency) : null

  const payOut = can("payouts") ? <Button onClick={() => setWithdrawing(true)} disabled={!canWithdraw}>{t("earnings.payOut")}</Button> : null

  return (
    <>
      {/* From 768px the title row carries Pay out (the design has no top bar); phones keep it on the balance. */}
      <PageHeader title={t("earnings.title")} action={payOut ? <span className="hidden md:block">{payOut}</span> : undefined} />
      <div className="space-y-3.5">
        {earnings.error && !earnings.data ? <Banner tone="destructive" title={errText(earnings.error.code)} action={<Button variant="secondary" size="sm" onClick={() => earnings.reload()}>{t("action.retry")}</Button>} /> : null}
        {earnings.loading && !earnings.data ? <Skeleton className="h-40 rounded-[28px]" /> : null}
        {earnings.data && !main ? (
          <div className="rounded-[20px] bg-white"><EmptyState icon={<Wallet />} title={t("earnings.empty.title")} description={t("earnings.empty.body", { days: earnings.data.holdDays })} /></div>
        ) : null}

        {main ? (
          <div className="flex flex-col gap-3 md:flex-row">
            <Hero eyebrow={t("earnings.availableToPay")} className="md:flex-[1.4]">
              <Amount value={main.available} currency={main.currency} size="display" className="text-[48px] leading-[52px] tracking-[-0.02em]" />
              <div className="mt-3 flex items-center justify-between gap-3 text-sm text-[#C5CAD6]">
                <span>{t("earnings.pending")} <Amount value={main.pending} currency={main.currency} className="text-sm" /></span>
                {can("payouts") ? <Button size="sm" className="md:hidden" onClick={() => setWithdrawing(true)} disabled={!canWithdraw}>{t("earnings.payOut")}</Button> : null}
              </div>
            </Hero>
            <Stat label={t("earnings.monthNet")} className="hidden md:flex md:flex-1" value={sum ? <Amount value={sum.net} currency={main.currency} className="text-[28px] font-bold leading-[34px]" /> : "—"} />
            <Stat label={t("earnings.fees")} className="hidden md:flex md:flex-1" value={sum ? <Amount value={sum.fees} currency={main.currency} className="text-[28px] font-bold leading-[34px]" /> : "—"} />
          </div>
        ) : null}

        {others.length ? (
          <Group title={t("earnings.otherCurrencies")}>
            {others.map((b) => <ListRow key={b.currency} title={`${t("earnings.available")} · ${b.currency}`} meta={<>{t("earnings.pending")} <Amount value={b.pending} currency={b.currency} className="text-[13px]" /></>} value={<Amount value={b.available} currency={b.currency} />} />)}
          </Group>
        ) : null}

        {can("payouts") && earnings.data && main && !canWithdraw ? <p className="px-1 text-sm text-ink-2">{t("earnings.withdraw.nothing")}</p> : null}

        {earnings.data && main ? <Activity key={activityKey} payouts={payouts.data?.payouts ?? []} canSeePayouts={can("payouts")} onChanged={() => { void earnings.reload(); void payouts.reload() }} /> : null}

        {earnings.data && main ? (
          <Group>
            <ListRow icon={<Receipt />} title={t("earnings.statement")} meta={t("earnings.statement.link")} href="/earnings/statement" chevron />
            {can("payouts") ? <ListRow icon={<Banknote />} title={t("earnings.nav.payouts")} meta={t("earnings.payouts.link")} href="/earnings/payouts" chevron /> : null}
            {can("payouts") ? <ListRow icon={<Wallet />} title={t("earnings.nav.methods")} meta={t("earnings.methods.link")} href="/settings?tab=business&section=payouts" chevron /> : null}
          </Group>
        ) : null}
      </div>
      {earnings.data ? (
        <WithdrawSheet open={withdrawing} onOpenChange={setWithdrawing} balances={balances} minPayout={earnings.data.minPayout} onDone={() => { void earnings.reload(); void payouts.reload(); setActivityKey((k) => k + 1) }} />
      ) : null}
    </>
  )
}
