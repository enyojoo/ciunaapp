"use client"
import { Amount, cn } from "@ciuna/ui-web"
import { formatMoneyDisplay } from "@ciuna/shared"
import { useT } from "@/lib/i18n"
import type { SellerOrder } from "./format"

const pct = (p: number) => String(Math.round(p * 100) / 100)

/** One line for cards and panels: what the seller earns after the Ciuna fee. Draws nothing when the fee is unknown or the order is cancelled. */
export function EarningsLine({ order, className }: { order: SellerOrder; className?: string }) {
  const { t } = useT()
  const e = order.earnings
  if (!e || order.status === "cancelled") return null
  return <p className={cn("text-sm text-muted", className)}>{t("orders.earnAfterFee", { amount: formatMoneyDisplay(e.net, e.currency ?? order.totals?.currency ?? "RUB") })}</p>
}

/** Fee and earn rows for the detail totals card. Reads as an estimate until the order is accepted. */
export function EarningsRows({ order }: { order: SellerOrder }) {
  const { t } = useT()
  const e = order.earnings
  if (!e || order.status === "cancelled") return null
  const cur = e.currency ?? order.totals?.currency ?? "RUB"
  return (
    <div className="mt-2 space-y-1.5 border-t border-hairline pt-3">
      <div className="flex justify-between text-sm text-muted"><span>{e.percent != null ? t("orders.feeRate", { percent: pct(e.percent) }) : t("orders.fee")}</span><span className="tabular-nums">−<Amount value={e.fee} currency={cur} breakdown /></span></div>
      <div className="flex items-baseline justify-between font-semibold"><span>{t("orders.earn")}</span><Amount value={e.net} currency={cur} size="large" breakdown /></div>
      {e.estimated ? <p className="text-xs text-muted">{t("orders.earnEstimate")}</p> : null}
    </div>
  )
}
