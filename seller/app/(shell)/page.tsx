"use client"
import * as React from "react"
import Link from "next/link"
import { ArrowRight, Check, Circle } from "@ciuna/ui-web"
import { Amount, PageHeader, Button, Skeleton, ProgressBar, StatusBadge, cn } from "@ciuna/ui-web"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { StatTile } from "@/components/home/stat-tile"
import { NeedsYou } from "@/components/home/needs-you"
import { useHomeData } from "@/components/home/home-data"

type Checklist = { status: string; checklist: Array<{ key: string; done: boolean }>; ready: boolean }

export default function HomePage() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const isExpert = merchant?.type === "expert"
  const setup = !!merchant && ["draft", "rejected", "in_review"].includes(merchant.status)
  const paused = merchant?.status === "paused" || merchant?.status === "suspended"
  const checklist = useQuery<Checklist>(setup ? "application" : null, () => api("/api/merchant/application"))
  const live = !!merchant && !setup
  const home = useHomeData({ enabled: live && !paused, orders: can("orders"), messages: can("messages"), earnings: can("earnings"), currency: merchant?.default_currency ?? "RUB" })
  if (!merchant) return null

  return (
    <>
      {/* The phone header already names the store; from 768px the page's own title row leads (bell reserved at its end). */}
      <div className="hidden md:block"><PageHeader title={t("nav.home")} /></div>
      {setup ? <SetupCard checklist={checklist.data} loading={checklist.loading && !checklist.data} canContinue={merchant.status !== "in_review"} /> : (
        <LiveHome home={home} isExpert={isExpert} paused={paused} />
      )}
    </>
  )
}

function SetupCard({ checklist, loading, canContinue }: { checklist?: Checklist; loading: boolean; canContinue: boolean }) {
  const { t } = useT()
  const done = checklist?.checklist.filter((i) => i.done).length ?? 0
  const total = checklist?.checklist.length ?? 0
  return (
    <section className="space-y-4">
      <div className="space-y-1.5">
        <h1 className="text-[28px] font-bold leading-[34px] md:hidden">{t("home.setup.title")}</h1>
        <h2 className="hidden text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2 md:block">{t("home.setup.title")}</h2>
        <p className="text-[15px] leading-[22px] text-ink-2">{t("home.setup.body")}</p>
      </div>
      {loading ? <Skeleton className="h-40 rounded-[20px]" /> : checklist ? (
        <>
          <ProgressBar value={done} max={total || 1} label={t("home.setup.progress")} valueText={t("home.setup.count", { done, total })} />
          <ul className="overflow-hidden rounded-[20px] bg-white">
            {checklist.checklist.map((i) => (
              <li key={i.key} className="relative flex min-h-14 items-center gap-3 px-4 py-2.5 [&+li]:before:absolute [&+li]:before:inset-x-4 [&+li]:before:top-0 [&+li]:before:h-px [&+li]:before:bg-hairline">
                {i.done ? <Check className="size-5 shrink-0 rounded-full bg-success-surface p-0.5 text-success-text" aria-hidden /> : <Circle className="size-5 shrink-0 text-subtle" aria-hidden />}
                <span className={cn("min-w-0 flex-1 text-base leading-[22px]", i.done ? "font-medium text-ink-2" : "font-semibold")}>{t(`setup.item.${i.key}`)}</span>
                <StatusBadge status={i.done ? "completed" : "draft"} label={t(i.done ? "setup.done" : "setup.todo")} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {canContinue ? <Link href="/settings?tab=business&section=verification" className="inline-block"><Button>{t("banner.draft.action")} <ArrowRight /></Button></Link> : null}
    </section>
  )
}

function LiveHome({ home, isExpert, paused }: { home: ReturnType<typeof useHomeData>; isExpert: boolean; paused: boolean }) {
  const { t } = useT()
  const { can } = useSeller()
  const showOrders = can("orders")
  const showEarnings = can("earnings")
  const loadingOrders = !paused && showOrders && !home.orders.data && home.orders.loading
  const loadingEarnings = !paused && showEarnings && !home.earnings.data && home.earnings.loading
  const d = home.aggregate?.delta?.orders
  const ordersToday = paused ? undefined : home.aggregate?.ordersToday ?? home.today?.orders
  const today = paused ? null : home.today
  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-4 lg:space-y-0">
      {/* Actions first, numbers second. */}
      {paused ? null : <NeedsYou data={home} isExpert={isExpert} loading={loadingOrders} />}
      {showOrders || showEarnings ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          {showOrders ? (
            <StatTile
              href={isExpert ? "/bookings" : "/orders"}
              label={t(isExpert ? "home.stat.bookings" : "home.stat.orders")}
              value={ordersToday ?? "–"}
              loading={loadingOrders}
              delta={d ? { direction: d.direction, text: t(d.direction === "up" ? "home.delta.up" : "home.delta.down", { count: d.amount }) } : null}
            />
          ) : null}
          {showEarnings ? (
            <StatTile
              href="/earnings"
              label={t("home.stat.net")}
              value={today ? <Amount value={Math.round(today.net)} currency={today.currency} className="text-[28px] font-bold leading-[34px] tracking-[-0.01em]" /> : "–"}
              loading={loadingEarnings}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
