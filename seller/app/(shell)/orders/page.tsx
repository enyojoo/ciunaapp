"use client"
import * as React from "react"
import Link from "next/link"
import { Inbox, Search } from "@ciuna/ui-web"
import { Button, EmptyState, PageHeader, SidePanel, Skeleton, Banner, cn, useToast } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { OrderCard } from "@/components/orders/order-card"
import { OrderDetail } from "@/components/orders/order-detail"
import { useMedia } from "@/hooks/use-media"
import { isNotCollected, type OrderTab, type SellerOrder } from "@/components/orders/format"

interface ListResponse { orders: SellerOrder[]; total: number; counts: { new: number; active: number } }

export default function OrdersPage() {
  const { t } = useT()
  const { can } = useSeller()
  if (!can("orders")) {
    return (
      <SellerNoAccess pageTitle={t("orders.title")} titleKey="orders.noAccess.title" bodyKey="orders.noAccess.body" />
    )
  }
  return <OrdersList />
}

function OrdersList() {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  // Phone under 768 (one pane), tablet 768 to 1023 (list and detail side by side), desktop 1024 and up (three board columns), panel inline from 1280.
  const tablet = useMedia("(min-width: 768px)")
  const wide = useMedia("(min-width: 1024px)")
  const xwide = useMedia("(min-width: 1280px)")
  const [q, setQ] = React.useState("")
  const [mode, setMode] = React.useState<"all" | "delivery" | "pickup">("all")
  const [today, setToday] = React.useState(false)
  const [tab, setTab] = React.useState<OrderTab>("new")
  const [selected, setSelected] = React.useState<string | null>(null)
  const searchRef = React.useRef<HTMLInputElement>(null)
  // The board fills the screen from its own top edge down to a 24px margin; only the columns scroll.
  const boardRef = React.useRef<HTMLDivElement>(null)
  const [boardH, setBoardH] = React.useState<number | undefined>(undefined)
  // Desktop shows New, Preparing and Ready side by side ("board"); Completed and Cancelled stay as tabs.
  const board = wide && (tab === "new" || tab === "active")
  const { data, error, loading, reload } = useQuery<ListResponse>(`orders:list:${board ? "new" : tab}`, () => api<ListResponse>(`/api/merchant/orders?status=${board ? "new" : tab}&limit=50`), { refreshMs: 30_000 })
  const active = useQuery<ListResponse>(board ? "orders:list:active" : null, () => api<ListResponse>("/api/merchant/orders?status=active&limit=50"), { refreshMs: 30_000 })

  // New-order alert: toast when the New count rises between polls. The toast region is aria-live.
  const prevNew = React.useRef<number | null>(null)
  const newCount = data?.counts.new
  React.useEffect(() => {
    if (typeof newCount !== "number") return
    if (prevNew.current !== null && newCount > prevNew.current) toast.show(t("orders.toast.newOrder"))
    prevNew.current = newCount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newCount])

  React.useEffect(() => {
    const base = t("orders.title")
    document.title = newCount ? `(${newCount}) ${base}` : base
    return () => { document.title = base }
  }, [newCount, t])

  // Desktop shortcut from the design: Cmd or Ctrl K jumps to search.
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && searchRef.current && searchRef.current.offsetParent) { e.preventDefault(); searchRef.current.focus() } }
    window.addEventListener("keydown", on)
    return () => window.removeEventListener("keydown", on)
  }, [])

  const keep = React.useCallback((list?: SellerOrder[]) => {
    if (!list) return list
    const needle = q.trim().toLowerCase()
    const start = new Date(); start.setHours(0, 0, 0, 0)
    return list.filter((o) => {
      if (needle && !`${o.publicId} ${o.customer?.name ?? ""}`.toLowerCase().includes(needle)) return false
      if (mode === "pickup" && o.fulfillmentMode !== "pickup") return false
      if (mode === "delivery" && !(o.fulfillmentMode === "delivery" || o.fulfillmentMode === "delivery_request")) return false
      if (today && new Date(o.createdAt) < start) return false
      return true
    })
  }, [q, mode, today])

  const cols = React.useMemo(() => {
    const act = keep(active.data?.orders)
    return [
      { key: "new", label: t("orders.status.new"), orders: keep(data?.orders) ?? [] as SellerOrder[] | undefined },
      // Accepted orders wait here with "Start preparing", then keep their place while they are prepared.
      { key: "preparing", label: t("orders.status.preparing"), orders: act?.filter((o) => (o.status === "accepted" || o.status === "preparing") && !o.pickup?.readyAt && !isNotCollected(o)) },
      // Ready holds pickup orders waiting at the counter, and the ones nobody collected.
      { key: "ready", label: t("orders.board.ready"), orders: act?.filter((o) => !!o.pickup?.readyAt || isNotCollected(o)) },
    ]
  }, [keep, data, active.data, t])

  const shown = board ? cols.flatMap((c) => c.orders ?? []) : keep(data?.orders) ?? []
  // The design always shows an order in the panel: open the first one until the seller picks another.
  const panelOn = tablet && !wide
  React.useEffect(() => {
    if (!panelOn) return
    if (!selected || !shown.some((o) => o.id === selected)) setSelected(shown[0]?.id ?? null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOn, shown.map((o) => o.id).join(",")])

  React.useLayoutEffect(() => {
    const fit = () => { const el = boardRef.current; if (el) setBoardH(Math.max(420, Math.round(window.innerHeight - el.getBoundingClientRect().top - 24))) }
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  })
  const filterChip = (on: boolean) => cn("inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "border-ink bg-ink text-white" : "border-hairline bg-white text-ink hover:bg-plate-quiet")
  const tabs: Array<{ value: OrderTab; label: string; count?: number }> = [
    ...(wide
      ? [{ value: "new" as const, label: t("orders.tab.board"), count: data?.counts.new }]
      : [
          { value: "new" as const, label: t("orders.tab.new"), count: data?.counts.new },
          { value: "active" as const, label: t("orders.tab.active"), count: data?.counts.active },
        ]),
    { value: "done" as const, label: t("orders.tab.done") },
    { value: "cancelled" as const, label: t("orders.tab.cancelled") },
  ]
  const selectedOrder = [...cols.flatMap((c) => c.orders ?? []), ...(data?.orders ?? [])].find((o) => o.id === selected)
  const onChanged = () => { void reload(); void active.reload() }
  const retry = <Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>

  const panel = selected ? (
    <aside aria-label={t("orders.title")} className={cn("flex flex-col overflow-y-auto rounded-[20px] border border-hairline bg-white p-5", xwide ? "sticky top-6 h-[calc(100dvh-10rem)] min-h-[480px] w-[340px] flex-none" : "sticky top-6 h-[calc(100dvh-10rem)] min-h-[480px] min-w-0 flex-1")}>
      <OrderDetail id={selected} embedded onChanged={onChanged} />
    </aside>
  ) : null

  const list = loading && !data ? (
    <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}</div>
  ) : error && !data ? (
    <Banner tone="destructive" title={errText(error.code)} action={retry} />
  ) : data && data.orders.length === 0 ? (
    <EmptyState icon={<Inbox />} title={t(`orders.empty.${tab}.title`)} description={t(`orders.empty.${tab}.body`)} />
  ) : (
    <>
      {error ? <div className="mb-3"><Banner tone="warning" title={errText(error.code)} action={retry} /></div> : null}
      <ul className={cn("flex flex-col gap-3", !tablet && "gap-3", tablet && !wide && "w-full max-w-[300px] gap-2.5", wide && "grid grid-cols-2 items-start")}>
        {(keep(data?.orders) ?? []).map((o) => (
          <li key={o.id} className="contents"><OrderCard variant={tablet && !wide && (tab === "new" || tab === "active") ? "board" : "row"} selected={(panelOn || wide) && o.id === selected} order={o} onChanged={onChanged} onOpen={panelOn || wide ? setSelected : undefined} /></li>
        ))}
      </ul>
    </>
  )

  return (
    <>
      {tablet ? (
        <div className="mb-5 flex items-center gap-3 pr-14">
          <h1 className="flex-none text-2xl font-bold tracking-tight text-ink">{t("orders.title")}</h1>
          <label className="ml-4 flex h-10 max-w-[420px] flex-1 items-center gap-2 rounded-xl border border-hairline bg-white px-3 text-sm text-ink-2 focus-within:ring-[3px] focus-within:ring-ring/50">
            <Search className="size-4 shrink-0" aria-hidden />
            <input ref={searchRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("orders.search")} aria-label={t("orders.search")} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-subtle" />
            <kbd className="ml-auto hidden rounded-md border border-hairline px-1.5 text-[11px] font-normal text-ink-2 lg:block">{"\u2318K"}</kbd>
          </label>
          <div className="ml-auto flex items-center gap-2" role="group" aria-label={t("orders.filter")}>
            <button type="button" aria-pressed={today} onClick={() => setToday((v) => !v)} className={filterChip(today)}>{t("orders.filter.today")}</button>
            <button type="button" aria-pressed={mode === "delivery"} onClick={() => setMode((m) => (m === "delivery" ? "all" : "delivery"))} className={cn(filterChip(mode === "delivery"), "max-lg:hidden")}>{t("orders.filter.delivery")}</button>
            <button type="button" aria-pressed={mode === "pickup"} onClick={() => setMode((m) => (m === "pickup" ? "all" : "pickup"))} className={cn(filterChip(mode === "pickup"), "max-lg:hidden")}>{t("orders.filter.pickup")}</button>
          </div>
        </div>
      ) : <PageHeader title={t("orders.title")} />}
      <div role="tablist" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
        {tabs.map((it) => {
          const on = it.value === (board ? "new" : tab)
          return (
            <button key={it.value} role="tab" aria-selected={on} type="button" onClick={() => setTab(it.value)} className={filterChip(on)}>
              {it.label}
              {typeof it.count === "number" && it.count > 0 ? <span className="text-xs opacity-70">{it.count}</span> : null}
            </button>
          )
        })}
      </div>
      <div role="tabpanel" aria-busy={loading}>
        {board && data && !error ? (
          <div ref={boardRef} style={{ height: boardH }} className="min-h-[420px] md:-mb-16">
            <div className="grid h-full min-w-0 grid-cols-3 gap-3.5">
              {cols.map((c) => (
                <section key={c.key} aria-label={c.label} className="flex min-h-0 min-w-0 flex-col gap-2.5 rounded-[20px] bg-plate-quiet p-2.5">
                  <h2 className="flex flex-none items-center justify-between px-1.5 py-1 text-sm font-[650] text-ink">
                    {c.label}
                    <span className="text-[13px] font-medium tabular-nums text-ink-2">{c.orders?.length ?? "–"}</span>
                  </h2>
                  {c.orders === undefined && active.loading ? <Skeleton className="h-32" /> : c.orders && c.orders.length > 0 ? (
                    <ul className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain pb-1 [scrollbar-width:thin]">
                      {c.orders.map((o) => <li key={o.id} className="contents"><OrderCard variant="board" selected={o.id === selected} order={o} onChanged={onChanged} onOpen={setSelected} /></li>)}
                    </ul>
                  ) : <p className="px-1 py-6 text-center text-sm text-muted">{t("orders.board.empty")}</p>}
                </section>
              ))}
            </div>
          </div>
        ) : tablet && !wide ? (
          <div className="flex items-start gap-3.5">
            <div className="w-[300px] flex-none">{list}</div>
            {panel}
          </div>
        ) : list}
      </div>
      {wide ? (
        <SidePanel open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); onChanged() } }} title={selectedOrder ? t("orders.number", { id: selectedOrder.publicId }) : t("orders.title")} className="sm:max-w-[440px]"
          headerAction={selected ? <Link href={`/orders/${encodeURIComponent(selected)}`} className="rounded-lg px-2 py-2 text-sm font-semibold text-primary-text outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">{t("orders.openFull")}</Link> : undefined}>
          {selected ? <OrderDetail id={selected} embedded sheet onChanged={onChanged} /> : null}
        </SidePanel>
      ) : null}
    </>
  )
}
