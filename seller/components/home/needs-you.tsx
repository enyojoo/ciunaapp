"use client"
import * as React from "react"
import Link from "next/link"
import { Bolt, CalendarCheck, Package, Truck, Store, MessageSquare, FileWarning, CheckCircle2 } from "@ciuna/ui-web"
import { Skeleton, buttonVariants, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { useSeller } from "@/lib/session"
import { clockTime, minutesUntil, splitDuration } from "@/components/orders/format"
import { useDate } from "@/components/earnings/format"
import type { useHomeData } from "./home-data"

interface Item { key: string; href: string; icon: React.ElementType; title: string; sub: string; /** The one row that leads: tinted plate and the filled button. */ alert?: boolean; action: "review" | "open" | "restock" }

/** "Needs you now": an eyebrow and one stat row per thing waiting (icon, title, one line, a small button), most urgent first. Each row is a real link; rows appear only when their data exists. */
export function NeedsYou({ data, isExpert, loading }: { data: ReturnType<typeof useHomeData>; isExpert: boolean; loading: boolean }) {
  const { t, locale } = useT()
  const { can } = useSeller()
  const date = useDate()
  const items: Item[] = []

  const newOrders = data.orders.data
  if (can("orders") && newOrders && newOrders.counts.new > 0) {
    const due = newOrders.orders.map((o) => o.dueAt).filter(Boolean).sort()[0]
    let sub = t("home.needs.acceptSub.none")
    if (due) {
      const mins = minutesUntil(due)
      const { hours, minutes } = splitDuration(mins)
      const span = hours > 0 ? t("orders.duration.hm", { h: hours, m: minutes }) : t("orders.duration.m", { m: minutes })
      sub = t(mins < 0 ? "home.needs.acceptSub.overdue" : "home.needs.acceptSub.due", { time: span })
    }
    const c = newOrders.counts.new
    items.push({ key: "accept", href: isExpert ? "/bookings" : "/orders", icon: isExpert ? CalendarCheck : Bolt, alert: !isExpert, action: isExpert ? "open" : "review", title: t(isExpert ? (c === 1 ? "home.needs.acceptBooking.one" : "home.needs.acceptBooking.other") : c === 1 ? "home.needs.new.one" : "home.needs.new.other", { count: c }), sub })
  }
  // Order of the list: accept, arrange delivery, pickups today, replies, stock, documents.
  const arrange = data.aggregate?.arrangeDelivery
  if (can("orders") && !isExpert && arrange && arrange.count > 0) {
    const mins = Math.max(0, -minutesUntil(arrange.since))
    const { hours, minutes } = splitDuration(mins)
    const time = hours > 0 ? t("orders.duration.hm", { h: hours, m: minutes }) : t("orders.duration.m", { m: minutes })
    items.push({ key: "arrange", href: arrange.count === 1 ? `/orders/${encodeURIComponent(arrange.orderId)}#arrange-delivery` : "/orders", icon: Truck, action: "open", title: t(arrange.count === 1 ? "home.needs.arrange.one" : "home.needs.arrange.other", { count: arrange.count }), sub: arrange.customerName ? t("home.needs.arrangeSub", { time, name: arrange.customerName }) : t("home.needs.arrangeSubNoName", { time }) })
  }
  const pickups = data.aggregate?.pickupsToday
  if (can("orders") && !isExpert && pickups && pickups.count > 0) {
    const next = pickups.next
    const sub = next ? [t("home.needs.pickupsNext", { time: clockTime(next.start, data.aggregate?.timeZone, locale) }), next.customerName, next.pointName].filter(Boolean).join(" · ") : t("home.needs.pickupsNone")
    items.push({ key: "pickups", href: "/orders", icon: Store, action: "open", title: t("home.needs.pickups", { count: pickups.count }), sub })
  }
  if (can("messages")) {
    const th = data.messages.data?.threads.find((x) => x.unread > 0)
    if (th) items.push({ key: "reply", href: `/messages/${encodeURIComponent(th.orderId)}`, icon: MessageSquare, action: "open", title: t("home.needs.reply", { name: th.customerName ?? t("messages.customer") }), sub: t("home.needs.replySub", { id: th.publicId }) })
  }
  const low = data.aggregate?.lowStock ?? []
  if (low.length > 0) items.push({ key: "stock", href: low.length === 1 ? `/catalog/${encodeURIComponent(low[0].id)}` : "/catalog", icon: Package, action: "restock", title: t(low.length === 1 ? "home.needs.lowStock.one" : "home.needs.lowStock.other", { count: low.length }), sub: low.map((p) => p.title).join(", ") })
  for (const d of data.aggregate?.documentsExpiring ?? []) items.push({ key: `doc-${d.kind}`, href: "/settings?tab=business&section=verification", icon: FileWarning, action: "open", title: t("home.needs.doc", { label: d.kind.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), date: date(d.expiresAt) }), sub: t("home.needs.docSub") })

  if (loading) return <section aria-busy="true" className="space-y-2.5"><Skeleton className="h-4 w-28" /><Skeleton className="h-[74px] rounded-[20px]" /><Skeleton className="h-[74px] rounded-[20px]" /></section>
  const waiting = !data.orders.data && !data.messages.data
  if (waiting) return null
  return (
    <section aria-labelledby="needs-now" className="space-y-2.5">
      <h2 id="needs-now" className="text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2">{t("home.needsNow")}</h2>
      {items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-[20px] bg-white p-4">
          <CheckCircle2 className="size-6 shrink-0 text-success-text" aria-hidden />
          <div><p className="text-[15px] font-semibold leading-[22px]">{t("home.needs.empty.title")}</p><p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("home.needs.empty.body")}</p></div>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((i) => (
            <li key={i.key}>
              <Link href={i.href} className={cn("flex items-center gap-3 rounded-[20px] p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", i.alert ? "bg-primary-tint" : "bg-white")}>
                <i.icon className={cn("size-6 shrink-0", i.alert && "text-primary-text")} aria-hidden />
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold leading-[22px] text-ink">{i.title}</span><span className="block text-[13px] font-medium leading-[18px] text-ink-2">{i.sub}</span></span>
                <span className={buttonVariants({ size: "sm", variant: i.alert ? "default" : "secondary" })}>{t(`home.action.${i.action}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
