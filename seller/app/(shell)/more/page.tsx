"use client"
import * as React from "react"
import Link from "next/link"
import { MessageSquare, UserRound, ShieldCheck, Users, Globe, LogOut, ChevronRight, Wallet, Package, Clock, Bell, Star, Landmark, HelpCircle, Lock, FileText } from "@ciuna/ui-web"
import { Amount, PageHeader, StatusBadge, LANGUAGE_LABELS, cn } from "@ciuna/ui-web"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { RegionLanguageRow } from "@/components/region-language"
import type { Balance, PayoutMethod } from "@/components/earnings/logic"
import type { ReviewsResponse } from "@/components/reviews/logic"

interface Row { href: string; icon: React.ElementType; label: string; hint?: React.ReactNode; badge?: { text: string; status: string }; /** Unread count: an orange pill. */ count?: number; show: boolean; /** Already in the sidebar from 768px, so it leaves More there. */ inSidebar?: boolean }

export default function MorePage() {
  const { merchant, can, signOut, me } = useSeller()
  const { t } = useT()
  const operating = !!merchant && ["live", "paused"].includes(merchant.status)
  // Hints reuse the same cached queries as the pages they lead to. A hint with no data is simply not drawn.
  const reviews = useQuery<ReviewsResponse>(operating && can("orders") ? "more:reviews" : null, () => api("/api/merchant/reviews?status=all&limit=1"))
  const earnings = useQuery<{ balances: Balance[] }>(operating && can("earnings") ? "earnings" : null, () => api("/api/merchant/earnings"))
  const methods = useQuery<{ methods: PayoutMethod[] }>(operating && can("payouts") ? "payout-methods" : null, () => api("/api/merchant/payout-methods"))
  const team = useQuery<{ members: unknown[] }>(can("team") ? "more:team" : null, () => api("/api/merchant/team"))
  const unread = useQuery<{ count: number }>("support:unread", () => api("/api/support/unread", { merchantId: null }), { refreshMs: 60_000 })
  if (!merchant) return null

  const top = earnings.data?.balances.slice().sort((a, b) => b.available - a.available)[0]
  const avg = reviews.data?.summary.avg
  const dflt = methods.data?.methods.find((m) => m.is_default) ?? methods.data?.methods[0]
  const verification = ({ draft: { text: t("more.verification.action"), status: "pending" }, in_review: { text: t("more.verification.review"), status: "pending" }, rejected: { text: t("more.verification.rejected"), status: "rejected" } } as Record<string, { text: string; status: string }>)[merchant.status] ?? { text: t("more.verification.verified"), status: "verified" }

  const business: Row[] = [
    { href: "/profile", icon: UserRound, label: t(merchant.type === "store" ? "more.storeProfile" : "more.expertProfile"), show: can("profile") },
    { href: "/messages", icon: MessageSquare, label: t("nav.messages"), show: can("messages"), inSidebar: true },
    { href: "/reviews", icon: Star, label: t("reviews.nav"), show: can("orders"), inSidebar: true, hint: typeof avg === "number" ? `${avg.toFixed(1)} ★` : undefined },
    { href: "/setup", icon: ShieldCheck, label: t("more.verification"), show: can("documents"), badge: verification },
    ...(merchant.type === "store"
      ? [{ href: "/catalog/fulfillment", icon: Package, label: t("more.fulfillment"), show: can("catalog") } as Row]
      : [{ href: "/availability", icon: Clock, label: t("nav.availability"), show: can("availability") } as Row]),
    { href: "/earnings", icon: Wallet, label: t("nav.earnings"), show: can("earnings"), inSidebar: true, hint: top ? <Amount value={top.available} currency={top.currency} /> : undefined },
    { href: "/earnings/methods", icon: Landmark, label: t("more.payoutMethods"), show: can("payouts"), hint: dflt ? `${dflt.label}${dflt.last4 ? ` ••${dflt.last4}` : ""}` : undefined },
  ]
  const settings: Row[] = [
    { href: "/settings/notifications", icon: Bell, label: t("more.alerts"), show: true, inSidebar: true },
    { href: "/settings/team", icon: Users, label: t("more.team"), show: can("team"), inSidebar: true, hint: team.data ? t(team.data.members.length === 1 ? "more.team.count.one" : "more.team.count", { count: team.data.members.length }) : undefined },
  ]

  const unreadCount = unread.data?.count ?? 0
  const account: Row[] = [
    { href: "/support", icon: HelpCircle, label: t("more.support"), show: true, count: unreadCount },
    { href: "/settings/security", icon: Lock, label: t("more.security"), show: true },
    { href: "/legal", icon: FileText, label: t("more.legal"), show: true },
  ]

  // The design Group: quiet uppercase title, one white plate (radius 20), rows 56px with a 40px icon tile and a hairline that starts after it.
  const rowCls = "relative flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-plate-quiet focus-visible:bg-plate-quiet [&+*]:before:absolute [&+*]:before:left-[68px] [&+*]:before:right-0 [&+*]:before:top-0 [&+*]:before:h-px [&+*]:before:bg-hairline"
  const tile = (Icon: React.ElementType) => <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-plate-quiet"><Icon className="size-5" aria-hidden /></span>
  const group = (title: string, rows: Row[]) => {
    const shown = rows.filter((r) => r.show)
    if (!shown.length) return null
    return (
      <section aria-label={title} className={shown.every((r) => r.inSidebar) ? "md:hidden" : undefined}>
        <h2 className="px-4 pb-2 text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2">{title}</h2>
        <div className="overflow-hidden rounded-[20px] bg-white">
          {shown.map((r) => (
            <Link key={r.href} href={r.href} className={cn(rowCls, r.inSidebar && "md:hidden")}>
              {tile(r.icon)}
              <span className="min-w-0 flex-1 text-base font-semibold leading-[22px]">{r.label}</span>
              {r.hint ? <span className="max-w-[40%] truncate text-[15px] font-semibold tabular-nums">{r.hint}</span> : null}
              {r.count ? <span aria-label={String(r.count)} className="min-w-6 rounded-full bg-primary px-2 py-0.5 text-center text-xs font-bold text-primary-foreground">{r.count}</span> : null}
              {r.badge ? <StatusBadge status={r.badge.status} label={r.badge.text} /> : null}
              <ChevronRight className="size-5 shrink-0 text-subtle" aria-hidden />
            </Link>
          ))}
        </div>
      </section>
    )
  }

  return (
    <div>
      <PageHeader title={t("nav.more")} description={me?.user.email} />
      {/* Full page width like every other page: one column on phones, two from 1024px (business on the left, settings and account on the right). */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">{group(t("more.group.business"), business)}</div>
        <div className="space-y-6">
          {group(t("more.group.settings"), settings)}
          {group(t("more.group.account"), account)}
          <div className="overflow-hidden rounded-[20px] bg-white">
            <RegionLanguageRow className={rowCls} />
            <button type="button" onClick={signOut} className={rowCls}>
              {tile(LogOut)}
              <span className="text-base font-semibold leading-[22px]">{t("action.signOut")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
