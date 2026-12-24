"use client"

import Link from "next/link"
import { Card } from "@/components/ui/card"
import { pill, words, fulfilTone, payTone } from "@/components/marketplace/order-summary"
import { formatDateTime } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { t } from "@/lib/i18n"

export interface CustomerContext {
  verification: string | null
  orders: { id: string; public_id: string; line: string; payment_state: string; fulfillment_state: string; created_at: string }[] | null
  requests: { id: string; public_id: string; subject: string; status: string; last_message_at: string }[] | null
}

const VERIFICATION: Record<string, [string, string]> = {
  approved: ["Verified", "success"],
  in_review: ["In review", "warning"],
  rejected: ["Rejected", "destructive"],
  not_started: ["Not verified", "neutral"],
}
const REQUEST_STATUS: Record<string, string> = { open: "Needs reply", awaiting_customer: "Waiting for customer", resolved: "Resolved" }

/** The customer beside the conversation. Refunds are made on the order, which holds the amount and the approval rules. */
export function CustomerContextPanel({ context, orderId, transferRef, onOpenRequest }: { context: CustomerContext; orderId: string | null; transferRef: string | null; onOpenRequest: (id: string) => void }) {
  const { can } = usePermissions()
  const [label, tone] = VERIFICATION[context.verification || ""] || VERIFICATION.not_started!
  const failed = <p className="text-sm text-muted-foreground">{t("Could not be loaded.")}</p>
  return (
    <Card className="min-w-0 gap-5 p-4" role="complementary" aria-label={t("Customer")}>
      {transferRef && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">{t("Transfer")}</h3>
          {can("transactions.read") ? <Link className="font-mono text-xs font-semibold text-primary-text underline" href="/transactions">{transferRef}</Link> : <span className="font-mono text-xs">{transferRef}</span>}
        </section>
      )}
      {context.verification !== null && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">{t("Verification")}</h3>
          <span className={pill(tone as never)}>{t(label)}</span>
        </section>
      )}
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t("Orders")}</h3>
        {!context.orders ? failed : context.orders.length === 0 ? <p className="text-sm text-muted-foreground">{t("No orders yet.")}</p> : (
          <ul className="space-y-3">
            {context.orders.map((o) => (
              <li key={o.id} className="space-y-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  {can("orders.manage") ? <Link className="font-mono text-xs font-semibold text-primary-text underline" href={`/marketplace?order=${o.id}`}>{o.public_id}</Link> : <span className="font-mono text-xs">{o.public_id}</span>}
                  {o.id === orderId && <span className={pill("warning")}>{t("This request")}</span>}
                </div>
                <div className="flex flex-wrap gap-1">
                  <span className={pill(payTone(o.payment_state))}>{words(o.payment_state)}</span>
                  <span className={pill(fulfilTone(o.fulfillment_state))}>{words(o.fulfillment_state)}</span>
                </div>
                <p className="text-xs text-muted-foreground">{formatDateTime(o.created_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t("Past requests")}</h3>
        {!context.requests ? failed : context.requests.length === 0 ? <p className="text-sm text-muted-foreground">{t("No earlier requests.")}</p> : (
          <ul className="space-y-3">
            {context.requests.map((r) => (
              <li key={r.id} className="text-sm">
                <button type="button" className="break-words text-left font-medium text-primary-text underline" onClick={() => onOpenRequest(r.id)}>{r.subject}</button>
                <p className="text-xs text-muted-foreground">{t(REQUEST_STATUS[r.status] || r.status)} · {formatDateTime(r.last_message_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  )
}
