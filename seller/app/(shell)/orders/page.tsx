"use client"
import * as React from "react"
import { Inbox, Search } from "@ciuna/ui-web"
import { Button, EmptyState, PageHeader, SidePanel, Skeleton, Tabs, Banner, useToast } from "@ciuna/ui-web"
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
  const wide = useMedia("(min-width: 1024px)")
  const xwide = useMedia("(min-width: 1280px)")
  const [q, setQ] = React.useState("")
  const [mode, setMode] = React.useState<"all" | "delivery" | "pickup">("all")
  const [today, setToday] = React.useState(false)
  const [tab, setTab] = React.useState<OrderTab>("new")
  // Desktop: the selected order opens in a side panel, so the board keeps its place.
  const [selected, setSelected] = React.useState<string | null>(null)
  // Desktop shows New, Accepted, Preparing and Ready side by side ("board"); Completed and Cancelled stay as tabs.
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
  const chip = (on: boolean) => `inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 ${on ? "border-ink bg-ink text-white" : "border-hairline bg-white text-ink hover:bg-plate-quiet"}`

  const tabs = [
    ...(wide
      ? [{ value: "new" as const, label: t("orders.tab.board"), count: data?.counts.new }]
      : [
          { value: "new" as const, label: t("orders.tab.new"), count: data?.counts.new },
          { value: "active" as const, label: t("orders.tab.active"), count: data?.counts.active },
        ]),
    { value: "done" as const, label: t("orders.tab.done") },
    { value: "cancelled" as const, label: t("orders.tab.cancelled") },
  ]

  return (
    <>
      {wide ? (
        <div className="mb-5 flex items-center gap-3">
          <h1 className="flex-none text-2xl font-bold tracking-tight text-ink">{t("orders.title")}</h1>
          <label className="ml-4 flex h-10 max-w-[420px] flex-1 items-center gap-2 rounded-xl border border-hairline bg-white px-3 text-sm text-ink-2 focus-within:ring-[3px] focus-within:ring-ring/50">
            <Search className="size-4 shrink-0" aria-hidden />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("orders.search")} aria-label={t("orders.search")} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-subtle" />
          </label>
          <div className="ml-auto flex items-center gap-2" role="group" aria-label={t("orders.filter")}>
            <button type="button" aria-pressed={today} onClick={() => setToday((v) => !v)} className={chip(today)}>{t("orders.filter.today")}</button>
            <button type="button" aria-pressed={mode === "delivery"} onClick={() => setMode((m) => (m === "delivery" ? "all" : "delivery"))} className={chip(mode === "delivery")}>{t("orders.filter.delivery")}</button>
            <button type="button" aria-pressed={mode === "pickup"} onClick={() => setMode((m) => (m === "pickup" ? "all" : "pickup"))} className={chip(mode === "pickup")}>{t("orders.filter.pickup")}</button>
          </div>
        </div>
      ) : <PageHeader title={t("orders.title")} description={t("orders.subtitle")} />}
      <Tabs value={board ? "new" : tab} onChange={setTab} items={tabs} className="mb-4" />
      <div role="tabpanel" aria-busy={loading}>
        {board && data && !error ? (
          <div className="flex items-start gap-3.5">
            <div className="min-w-0 flex-1">
              <Board newOrders={keep(data.orders) ?? []} active={keep(active.data?.orders)} loadingActive={active.loading && !active.data} onOpen={setSelected} selectedId={selected} onChanged={() => { void reload(); void active.reload() }} />
            </div>
            {xwide && selected ? (
              <aside aria-label={t("orders.title")} className="sticky top-20 max-h-[calc(100dvh-6rem)] w-[340px] flex-none overflow-y-auto rounded-[20px] border border-hairline bg-white p-5">
                <OrderDetail id={selected} embedded />
              </aside>
            ) : null}
          </div>
        ) : loading && !data ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44" />)}
          </div>
        ) : error && !data ? (
          <Banner tone="destructive" title={errText(error.code)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} />
        ) : data && data.orders.length === 0 ? (
          <EmptyState icon={<Inbox />} title={t(`orders.empty.${tab}.title`)} description={t(`orders.empty.${tab}.body`)} />
        ) : (
          <>
            {error ? <div className="mb-3"><Banner tone="warning" title={errText(error.code)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} /></div> : null}
            <ul className="grid gap-3 md:grid-cols-2">
              {data?.orders.map((o) => (
                <li key={o.id} className="contents"><OrderCard order={o} onChanged={() => void reload()} /></li>
              ))}
            </ul>
          </>
        )}
      </div>
      {wide && !xwide ? (
        <SidePanel open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); void reload(); void active.reload() } }} title={t("orders.title")} className="sm:max-w-[420px]">
          {selected ? <OrderDetail id={selected} embedded /> : null}
        </SidePanel>
      ) : null}
    </>
  )
}

function Board({ newOrders, active, loadingActive, onChanged, onOpen, selectedId }: { newOrders: SellerOrder[]; active?: SellerOrder[]; loadingActive: boolean; onChanged: () => void; onOpen: (id: string) => void; selectedId?: string | null }) {
  const { t } = useT()
  const cols: Array<{ key: string; label: string; orders: SellerOrder[] | undefined }> = [
    { key: "new", label: t("orders.status.new"), orders: newOrders },
    { key: "accepted", label: t("orders.status.accepted"), orders: active?.filter((o) => o.status === "accepted" && !o.pickup?.readyAt && !isNotCollected(o)) },
    { key: "preparing", label: t("orders.status.preparing"), orders: active?.filter((o) => o.status === "preparing" && !o.pickup?.readyAt && !isNotCollected(o)) },
    // Ready holds pickup orders waiting at the counter, and the ones nobody collected.
    { key: "ready", label: t("orders.board.ready"), orders: active?.filter((o) => !!o.pickup?.readyAt || isNotCollected(o)) },
  ]
  return (
    <div className="grid grid-cols-4 items-start gap-2.5">
      {cols.map((c) => (
        <section key={c.key} aria-label={c.label} className="min-w-0 rounded-[20px] bg-plate-quiet p-2.5">
          <h2 className="mb-2.5 flex items-center justify-between px-1.5 pt-1 text-sm font-semibold text-ink">
            {c.label}
            <span className="text-sm font-normal tabular-nums text-ink-2">{c.orders?.length ?? "–"}</span>
          </h2>
          {c.orders === undefined && loadingActive ? <Skeleton className="h-32" /> : c.orders && c.orders.length > 0 ? (
            <ul className="flex flex-col gap-2.5">
              {c.orders.map((o) => <li key={o.id} className="contents"><OrderCard compact selected={o.id === selectedId} order={o} onChanged={onChanged} onOpen={onOpen} /></li>)}
            </ul>
          ) : <p className="px-1 py-6 text-center text-sm text-muted">{t("orders.board.empty")}</p>}
        </section>
      ))}
    </div>
  )
}
