"use client"
import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { BrandLogo } from "@ciuna/shared"
import { cn, Banner, Button, Skeleton } from "@ciuna/ui-web"
import { Bell } from "@ciuna/ui-web"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { api } from "@/lib/api"
import { navFor, MORE_ITEM } from "./nav"
import { MerchantSwitcher } from "./merchant-switcher"
import { useNewCount } from "./use-new-count"
import { RouteGuard } from "./route-guard"
import { RequireTwoStep } from "@/components/two-step/gate"
import { needsCode } from "@/lib/two-step"
import { useOrderAlerts } from "@/hooks/use-order-alerts"

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, session, me, merchant, can, refresh } = useSeller()
  const { t } = useT()
  const { live, count: newCount } = useNewCount()
  const pathname = usePathname()
  const router = useRouter()
  useOrderAlerts(live, newCount)

  // A password-only session on an account with an authenticator goes back for the code.
  React.useEffect(() => {
    if (!session) return
    void needsCode().then((yes) => { if (yes) router.replace(`/login?step=code&next=${encodeURIComponent(window.location.pathname)}`) })
  }, [session, router])

  React.useEffect(() => {
    if (!ready) return
    if (!session) router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    else if (me && me.merchants.length === 0) router.replace("/onboarding")
  }, [ready, session, me, pathname, router])

  if (!ready || !session || !me || !merchant)
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6" aria-busy="true" aria-label={t("state.loading")}>
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    )

  const items = navFor(merchant.type).filter((i) => i.ready && (!i.permission || can(i.permission)))
  const bottom = items.filter((i) => i.primary).slice(0, 4)
  const expert = merchant.type === "expert"
  const badgeOf = (i: { badge?: "new" }) => (i.badge === "new" ? newCount : 0)

  async function resume() {
    await api("/api/merchant/status", { method: "POST", json: { status: "live" } })
    await refresh()
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[72px_1fr] lg:grid-cols-[248px_1fr] print:block">
      {/* 72px icon rail from 768px, 248px sidebar from 1024px */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-hairline bg-white md:flex">
        <div className="flex justify-center px-3 pb-4 pt-6 lg:block lg:px-5"><span className="lg:hidden"><BrandLogo size="lg" mark /></span><span className="hidden lg:block"><BrandLogo size="lg" /></span></div>
        <nav aria-label={t("nav.main")} className="flex-1 space-y-0.5 overflow-y-auto px-3">
          {[...items, { ...MORE_ITEM, ready: true }].map((i) => {
            const active = isActive(pathname, i.href)
            const Icon = i.icon
            const n = badgeOf(i as { badge?: "new" })
            return (
              <Link key={i.href} href={i.href} title={t(i.labelKey)} aria-current={active ? "page" : undefined} className={cn("relative flex h-10 items-center justify-center gap-2.5 rounded-xl text-sm font-semibold transition-colors lg:justify-start lg:px-3", active ? "bg-ink text-white" : "text-ink-2 hover:bg-plate-quiet")}>
                <Icon className="size-[18px]" aria-hidden />
                <span className="sr-only lg:not-sr-only lg:flex-1">{t(i.labelKey)}</span>
                {n ? <span className="absolute right-1.5 top-1 min-w-5 rounded-full bg-primary px-1 text-center text-[11px] font-bold leading-5 text-primary-foreground lg:static lg:ml-auto">{n > 99 ? "99+" : n}</span> : null}
              </Link>
            )
          })}
        </nav>
        <div className="border-t border-hairline p-3"><MerchantSwitcher rail /></div>
      </aside>

      <div className="min-w-0">
        {/* phone header: canvas, store name at the start, bell at the end (the design Header, no rule under it) */}
        <header className="sticky top-0 z-30 flex min-h-12 items-center justify-between gap-3 bg-background px-4 pt-safe md:hidden">
          <MerchantSwitcher compact />
          {live ? (
            <Link href={expert ? "/bookings" : "/orders"} aria-label={newCount ? t("shell.notifications.count", { count: newCount }) : t("shell.notifications")} className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Bell className="size-5" aria-hidden />
              {newCount ? <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center text-[11px] font-bold leading-5 text-primary-foreground">{newCount > 99 ? "99+" : newCount}</span> : null}
            </Link>
          ) : null}
        </header>

        <main className="relative mx-auto w-full max-w-[1120px] px-4 pb-nav pt-5 sm:px-6 md:px-7 md:pt-6">
          {/* The design has no top bar from 768px: the bell sits at the end of each page's title row. */}
          {live ? (
            <Link href={expert ? "/bookings" : "/orders"} aria-label={newCount ? t("shell.notifications.count", { count: newCount }) : t("shell.notifications")} className="absolute right-7 top-6 z-10 hidden size-10 items-center justify-center rounded-full bg-white text-ink shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 md:flex print:hidden">
              <Bell className="size-5" aria-hidden />
              {newCount ? <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center text-[11px] font-bold leading-5 text-primary-foreground">{newCount > 99 ? "99+" : newCount}</span> : null}
            </Link>
          ) : null}
          <StatusBanner status={merchant.status} reason={merchant.rejection_reason} onResume={resume} />
          <RequireTwoStep required={merchant.two_step_required === true}><RouteGuard>{children}</RouteGuard></RequireTwoStep>
        </main>

        {/* bottom tab bar on phones: white plate, hairline above, tinted pill behind the active icon (stroke 2 when active) */}
        <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 flex bg-white px-2 pt-1.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--hairline)] md:hidden">
          {[...bottom, { ...MORE_ITEM, ready: true }].map((i) => {
            const active = isActive(pathname, i.href)
            const Icon = i.icon
            const n = badgeOf(i as { badge?: "new" })
            return (
              <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-12 flex-1 flex-col items-center gap-[3px] pt-1 text-[11px] font-semibold outline-none", active ? "text-ink" : "text-ink-2")}>
                <span className={cn("relative flex h-8 w-14 items-center justify-center rounded-2xl transition-colors", active && "bg-primary-tint text-primary-text")}>
                  <Icon className="size-6" data-active={active} aria-hidden />
                  {n ? <span className="absolute -top-0.5 right-2.5 h-[18px] min-w-[18px] rounded-[9px] border-2 border-white bg-primary px-1 text-center text-[11px] font-normal not-italic leading-[14px] text-primary-foreground">{n > 99 ? "99+" : n}</span> : null}
                </span>
                {t(i.labelKey)}
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}

function StatusBanner({ status, reason, onResume }: { status: string; reason: string | null; onResume: () => void }) {
  const { t } = useT()
  const [busy, setBusy] = React.useState(false)
  if (status === "live") return null
  const common = "mb-5"
  if (status === "draft")
    return <div className={common}><Banner tone="warning" title={t("banner.draft.title")} action={<Link href="/settings?tab=business&section=verification"><Button size="sm">{t("banner.draft.action")}</Button></Link>} /></div>
  if (status === "in_review")
    return <div className={common}><Banner tone="neutral" title={t("banner.review.title")}>{t("banner.review.body")}</Banner></div>
  if (status === "rejected")
    return <div className={common}><Banner tone="destructive" title={t("banner.rejected.title")} action={<Link href="/settings?tab=business&section=verification"><Button size="sm" variant="secondary">{t("banner.draft.action")}</Button></Link>}>{reason}</Banner></div>
  if (status === "suspended")
    return <div className={common}><Banner tone="destructive" title={t("banner.suspended.title")}>{reason}</Banner></div>
  return <div className={common}><Banner tone="warning" title={t("banner.paused.title")} action={<Button size="sm" busy={busy} onClick={async () => { setBusy(true); try { await onResume() } finally { setBusy(false) } }}>{t("banner.paused.action")}</Button>} /></div>
}
