"use client"

import Link from "next/link"
import { ChevronRight, CreditCard, HandHelping, ClipboardCheck, ShieldCheck, Store, Wallet, CheckCircle2, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useQueues, type QueueKey } from "@/lib/office-queues"
import { usePermissions } from "@/lib/permissions"
import { t } from "@/lib/i18n"

const ROWS: Array<{ key: QueueKey; label: string; href: string; icon: LucideIcon }> = [
  { key: "merchants", label: "Merchant applications", href: "/merchants", icon: Store },
  { key: "transactions", label: "Transfers pending", href: "/transactions", icon: CreditCard },
  { key: "listings", label: "Listings in review", href: "/catalog-review", icon: ClipboardCheck },
  { key: "payouts", label: "Payouts waiting", href: "/finance/payouts", icon: Wallet },
  { key: "kyc", label: "KYC waiting", href: "/kyc", icon: ShieldCheck },
  { key: "support", label: "Support, unanswered", href: "/assistant", icon: HandHelping },
]

function age(iso: string | null | undefined) {
  if (!iso) return null
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  return min < 60 ? t("{n} min", { n: min }) : min < 48 * 60 ? t("{n} h", { n: Math.round(min / 60) }) : t("{n} d", { n: Math.round(min / 1440) })
}

/**
 * "Needs attention" on the OfficeDashboard card: what is waiting for the signed-in role. Counts come from
 * `GET /api/admin/queues`, which only returns the queues the role may work, so this list and the sidebar agree.
 */
export function NeedsAction() {
  const { ready: permsReady } = usePermissions()
  const { queues, ready, error, refresh } = useQueues()

  if (!permsReady) return null
  const rows = ROWS.filter((r) => queues[r.key]).map((r) => ({ ...r, q: queues[r.key]! }))
  const waiting = rows.filter((r) => r.q.unavailable || r.q.count > 0)
  if (ready && rows.length === 0) return null

  return (
    <section data-testid="needs-action" className="rounded-2xl border bg-card p-5">
      <h2 className="mb-2 text-base font-semibold">{t("Needs attention")}</h2>
      {error ? (
        <div className="flex flex-wrap items-center gap-3 text-sm" role="alert">
          <span className="text-destructive-text">{t("Could not load the queues.")}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>{t("Retry")}</Button>
        </div>
      ) : !ready ? (
        <div className="space-y-3" aria-busy="true" aria-label={t("Loading the queues")}>
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : waiting.length === 0 ? (
        <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
          <CheckCircle2 className="size-4 text-success" aria-hidden />
          {t("All clear. Nothing is waiting for you right now.")}
        </p>
      ) : (
        <ul className="divide-y">
          {waiting.map(({ key, label, href, icon: Icon, q }) => (
            <li key={key}>
              <Link href={href} className="flex items-center gap-3 rounded-xl py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-muted text-muted-foreground"><Icon className="size-[18px]" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block min-w-0 break-words text-[15px] font-semibold text-foreground">{t(label)}</span>
                  <span className="block text-[13px] text-muted-foreground">
                    {q.unavailable ? t("Not available yet") : (
                      <>
                        {t("{count} waiting").split("{count}")[0]}<span data-testid={`needs-${key}`}>{q.count}</span>{t("{count} waiting").split("{count}")[1]}
                        {q.over_sla ? ` · ${t("{n} over SLA", { n: q.over_sla })}` : ""}
                        {age(q.oldest) ? ` · ${t("oldest {age}", { age: age(q.oldest)! })}` : ""}
                      </>
                    )}
                  </span>
                </span>
                {!q.unavailable && q.over_sla ? <span className="rounded-full bg-destructive-surface px-2.5 py-1 text-xs font-semibold text-destructive-text">{t("Overdue")}</span> : null}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
