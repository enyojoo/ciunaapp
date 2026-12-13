"use client"
import * as React from "react"
import Link from "next/link"
import { Package, Plus, Search, Truck, Upload } from "@ciuna/ui-web"
import { Amount, Banner, Button, Card, EmptyState, PageHeader, SidePanel, Skeleton, StatusBadge, Switch, cn, useToast } from "@ciuna/ui-web"
import { RequirePermission } from "@/components/no-access"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { useMedia } from "@/hooks/use-media"
import { PRODUCTS_KEY, num, type Product } from "@/components/catalog/shared"
import { ProductPanel } from "@/components/catalog/product-panel"
import { rowStatus, Thumb } from "@/components/catalog/ui"

type Filter = "all" | "review" | "out" | "drafts"
type Resp = { products: Product[]; total: number }

export default function CatalogPage() {
  return <RequirePermission permission="catalog"><CatalogPageContent /></RequirePermission>
}

function CatalogPageContent() {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const { merchant } = useSeller()
  const tablet = useMedia("(min-width: 768px)")
  const desktop = useMedia("(min-width: 1280px)")
  const [filter, setFilter] = React.useState<Filter>("all")
  const [text, setText] = React.useState("")
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [pending, setPending] = React.useState<Set<string>>(new Set())
  const [selected, setSelected] = React.useState<string | null>(null)

  // One fetch of the whole catalog: the chips count from it and filtering is instant.
  const q = useQuery<Resp>(PRODUCTS_KEY, () => api<Resp>("/api/merchant/products?limit=200"))
  const all = q.data?.products ?? []
  const isFood = merchant?.service_line === "food"
  const needle = text.trim().toLowerCase()

  const counts = {
    all: all.length,
    review: all.filter((p) => p.review_status === "pending").length,
    out: all.filter((p) => p.sold_out && p.status !== "archived").length,
    drafts: all.filter((p) => p.status === "draft").length,
  }
  const products = all.filter((p) => {
    if (needle && !p.title.toLowerCase().includes(needle)) return false
    if (filter === "review") return p.review_status === "pending"
    if (filter === "out") return p.sold_out && p.status !== "archived"
    if (filter === "drafts") return p.status === "draft"
    return true
  })
  const canPublish = merchant?.status === "live"
  // The design opens the first row in the panel by default on a wide screen.
  const activeId = selected && products.some((p) => p.id === selected) ? selected : desktop ? products[0]?.id ?? null : null
  const active = products.find((p) => p.id === activeId) ?? null

  /** Optimistic PATCH: apply now, roll back and say why if the API refuses. */
  async function patch(p: Product, change: Partial<Product>, okMessage: string) {
    if (pending.has(p.id)) return
    const apply = (fn: (x: Product) => Product) => q.setData((d) => (d ? { ...d, products: d.products.map((x) => (x.id === p.id ? fn(x) : x)) } : d))
    setPending((s) => new Set(s).add(p.id))
    apply((x) => ({ ...x, ...change }))
    try {
      const body: Record<string, unknown> = {}
      if ("sold_out" in change) body.sold_out = change.sold_out
      if ("list_price" in change) body.list_price = change.list_price
      const res = await api<{ product: Product }>(`/api/merchant/products/${p.id}`, { method: "PATCH", json: body })
      apply(() => res.product)
      invalidate(PRODUCTS_KEY)
      toast.show(okMessage)
    } catch (e) {
      apply((x) => ({ ...x, sold_out: p.sold_out, list_price: p.list_price }))
      toast.show(errText(e instanceof ApiError ? e.code : undefined), "error")
    } finally {
      setPending((s) => { const n = new Set(s); n.delete(p.id); return n })
    }
  }
  const setStock = (p: Product, inStock: boolean) => patch(p, { sold_out: !inStock }, inStock ? t("catalog.toast.soldOutOff") : t("catalog.toast.soldOutOn"))
  const setPrice = (p: Product, v: number) => patch(p, { list_price: v }, t("catalog.toast.priceSaved"))
  const onSaved = (p: Product) => q.setData((d) => (d ? { ...d, products: d.products.map((x) => (x.id === p.id ? p : x)) } : d))

  const chips: Array<{ value: Filter; label: string; count?: number }> = [
    { value: "all", label: t("catalog.tab.all"), count: counts.all },
    { value: "review", label: t("catalog.chip.review"), count: counts.review },
    { value: "out", label: t("catalog.chip.out"), count: counts.out },
    { value: "drafts", label: t("catalog.chip.drafts") },
  ]
  const addLabel = isFood ? t("catalog.action.addDish") : t("catalog.action.add")
  const firstLoad = q.loading && !q.data
  const nothingAtAll = !firstLoad && all.length === 0

  return (
    <div className="mx-auto w-full">
      {/* Phone: large title with search and Add. From 768px the title row carries the search and the actions (no top bar). */}
      <div className="md:hidden">
        <PageHeader
          title={t("catalog.title")}
          action={
            <div className="flex items-center gap-2">
              <button type="button" aria-label={t("catalog.search")} aria-pressed={searchOpen} onClick={() => setSearchOpen((v) => !v)} className="flex size-10 items-center justify-center rounded-full bg-white text-ink shadow-raised outline-none focus-visible:ring-2 focus-visible:ring-ring"><Search className="size-5" aria-hidden /></button>
              <Button asChild size="sm"><Link href="/catalog/new"><Plus />{t("catalog.action.addShort")}</Link></Button>
            </div>
          }
        />
        {searchOpen ? (
          <label className="mb-3 flex h-12 items-center gap-2 rounded-[14px] border border-input-edge bg-white px-3.5 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary-tint">
            <Search className="size-5 shrink-0 text-ink-2" aria-hidden />
            <input autoFocus type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("catalog.search")} aria-label={t("catalog.search")} className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-subtle" />
          </label>
        ) : null}
      </div>
      <div className="mb-5 hidden items-center gap-3 md:flex md:pr-14">
        <h1 className="flex-none text-2xl font-bold tracking-tight text-ink">{t("catalog.title")}</h1>
        <label className="ml-4 flex h-10 max-w-[420px] flex-1 items-center gap-2 rounded-xl border border-hairline bg-white px-3 text-sm text-ink-2 focus-within:ring-[3px] focus-within:ring-ring/50">
          <Search className="size-4 shrink-0" aria-hidden />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("catalog.searchShort")} aria-label={t("catalog.search")} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-subtle" />
        </label>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="secondary" className="hidden lg:inline-flex"><Link href="/catalog/import"><Upload />{t("catalog.action.importShort")}</Link></Button>
          <Button asChild><Link href="/catalog/new"><Plus />{addLabel}</Link></Button>
        </div>
      </div>

      {!canPublish && merchant ? <div className="mb-4"><Banner tone="neutral" title={t("catalog.form.publishLater")} /></div> : null}

      <div className="mb-3 flex gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={t("catalog.filter")}>
        {chips.map((c) => (
          <button key={c.value} type="button" aria-pressed={filter === c.value} onClick={() => setFilter(c.value)} className={cn("inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", filter === c.value ? "border-ink bg-ink text-white" : "border-hairline bg-white text-ink hover:bg-plate-quiet")}>
            {c.label}
            {typeof c.count === "number" ? <span className="text-xs font-semibold opacity-70">{c.count}</span> : null}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-x-5 text-sm font-semibold">
        <Link href="/catalog/fulfillment" className="inline-flex min-h-9 items-center gap-1.5 text-primary-text hover:underline"><Truck className="size-4" aria-hidden />{t("catalog.link.fulfilment")}</Link>
        <Link href="/catalog/import" className="inline-flex min-h-9 items-center gap-1.5 text-primary-text hover:underline lg:hidden"><Upload className="size-4" aria-hidden />{t("catalog.action.import")}</Link>
      </div>

      {q.error && !q.data ? (
        <Banner tone="destructive" title={errText(q.error.code)} action={<Button size="sm" variant="secondary" onClick={() => void q.reload()}>{t("action.retry")}</Button>} />
      ) : firstLoad ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : products.length === 0 ? (
        <Card className="rounded-[20px]">
          <EmptyState
            icon={<Package />}
            title={nothingAtAll ? t("catalog.empty.title") : t("catalog.empty.noMatch")}
            description={nothingAtAll ? t("catalog.empty.body") : undefined}
            action={nothingAtAll ? <Button asChild size="lg"><Link href="/catalog/new"><Plus />{addLabel}</Link></Button> : undefined}
          />
        </Card>
      ) : (
        <>
          {/* Phone: grouped rows with a stock toggle on every one. */}
          <ul className="overflow-hidden rounded-[20px] bg-white md:hidden">
            {products.map((p) => <PhoneRow key={p.id} p={p} busy={pending.has(p.id)} onStock={(v) => setStock(p, v)} />)}
          </ul>

          {/* From 768px: table with inline stock and price; the editor opens beside it (1280px) or slides over (tablet). */}
          <div className="hidden items-start gap-3.5 md:flex">
            <div className="min-w-0 flex-1">
              <ProductTable products={products} activeId={activeId} pending={pending} onSelect={setSelected} onStock={setStock} onPrice={setPrice} isFood={isFood} />
              {!desktop ? <p className="mt-3 text-[13px] font-medium leading-[18px] text-ink-2">{t("catalog.edit.selectRow")}</p> : null}
            </div>
            {desktop && active ? (
              <aside aria-label={active.title} className="sticky top-6 flex min-h-[560px] w-[340px] flex-none flex-col self-stretch rounded-[20px] border border-hairline bg-white p-5">
                <ProductPanel key={active.id} product={active} onSaved={onSaved} />
              </aside>
            ) : null}
          </div>
        </>
      )}

      {tablet && !desktop ? (
        <SidePanel open={Boolean(selected && active)} onOpenChange={(o) => { if (!o) setSelected(null) }} title={active?.title ?? t("catalog.title")} className="sm:max-w-[420px]">
          {active ? <div className="flex min-h-full flex-col"><ProductPanel key={active.id} product={active} onSaved={onSaved} embedded /></div> : null}
        </SidePanel>
      ) : null}
    </div>
  )
}

function PhoneRow({ p, busy, onStock }: { p: Product; busy: boolean; onStock: (inStock: boolean) => void }) {
  const { t } = useT()
  const sale = p.sale_price !== null && p.sale_price !== undefined && Number(p.sale_price) > 0
  const st = rowStatus(p)
  return (
    <li className="relative flex min-h-14 items-center gap-3 px-4 py-2.5 [&+&]:before:absolute [&+&]:before:inset-x-4 [&+&]:before:top-0 [&+&]:before:h-px [&+&]:before:bg-hairline">
      <Link href={`/catalog/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Thumb src={p.image_url} className="size-12" />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold leading-[22px] text-ink">{p.title}</p>
          <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-medium leading-[18px] text-ink-2">
            <Amount value={sale ? p.sale_price : p.list_price} currency={p.fixed_currency} className="!text-[13px]" />
            {sale ? <Amount value={p.list_price} currency={p.fixed_currency} className="!text-[13px] line-through" /> : null}
          </p>
        </div>
      </Link>
      <StatusBadge status={st.status} label={t(st.key)} />
      {p.status !== "archived" ? <Switch checked={!p.sold_out} onCheckedChange={onStock} disabled={busy} label={t("catalog.stock.inStockToggle", { title: p.title })} /> : null}
    </li>
  )
}

function ProductTable({ products, activeId, pending, onSelect, onStock, onPrice, isFood }: { products: Product[]; activeId: string | null; pending: Set<string>; onSelect: (id: string) => void; onStock: (p: Product, inStock: boolean) => void; onPrice: (p: Product, v: number) => void; isFood: boolean }) {
  const { t } = useT()
  const th = "border-b border-hairline bg-background px-3.5 py-2.5 text-left text-xs font-semibold uppercase tracking-[.04em] text-ink-2"
  const td = "border-b border-hairline px-3.5 py-[11px]"
  return (
    <div className="overflow-x-auto rounded-[20px] border border-hairline bg-white">
      <table className="w-full border-collapse text-[13px] font-medium leading-[18px]">
        <thead>
          <tr>
            <th scope="col" className={th}>{isFood ? t("catalog.col.dish") : t("catalog.col.product")}</th>
            <th scope="col" className={cn(th, "hidden lg:table-cell")}>{t("catalog.col.category")}</th>
            <th scope="col" className={cn(th, "text-right")}>{t("catalog.col.price")}</th>
            <th scope="col" className={th}>{t("catalog.col.stock")}</th>
            <th scope="col" className={th}>{t("catalog.col.status")}</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => {
            const st = rowStatus(p)
            const on = p.id === activeId
            return (
              <tr key={p.id} className="[&:last-child>td]:border-b-0">
                <td className={cn(td, on && "bg-primary-tint")}>
                  <button type="button" onClick={() => onSelect(p.id)} aria-current={on || undefined} className="flex w-full min-w-0 items-center gap-3 rounded-lg text-left text-ink outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    <span className="truncate">{p.title}</span>
                  </button>
                </td>
                <td className={cn(td, "hidden text-ink-2 lg:table-cell", on && "bg-primary-tint")}>{t(`catalog.cat.${p.category}`)}</td>
                <td className={cn(td, "whitespace-nowrap text-right tabular-nums", on && "bg-primary-tint")}>
                  <InlinePrice p={p} busy={pending.has(p.id)} onSave={(v) => onPrice(p, v)} />
                </td>
                <td className={cn(td, on && "bg-primary-tint")}>
                  {p.status !== "archived" ? <Switch checked={!p.sold_out} onCheckedChange={(v) => onStock(p, v)} disabled={pending.has(p.id)} label={t("catalog.stock.inStockToggle", { title: p.title })} /> : null}
                </td>
                <td className={cn(td, on && "bg-primary-tint")}><StatusBadge status={st.status} label={t(st.key)} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Price as text; click to edit in place, Enter or leaving the field saves, Escape cancels. */
function InlinePrice({ p, busy, onSave }: { p: Product; busy: boolean; onSave: (v: number) => void }) {
  const { t } = useT()
  const [editing, setEditing] = React.useState(false)
  const [v, setV] = React.useState("")
  const sale = p.sale_price !== null && p.sale_price !== undefined && Number(p.sale_price) > 0
  if (p.status === "archived") return <Amount value={p.list_price} currency={p.fixed_currency} className="!text-[13px]" />
  function commit() {
    setEditing(false)
    const n = num(v)
    if (n > 0 && n !== Number(p.list_price)) onSave(n)
  }
  if (editing) {
    return (
      <input autoFocus inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false) }} aria-label={t("catalog.field.listPrice")} className="h-9 w-24 rounded-[10px] border border-primary bg-white px-2 text-right text-[13px] tabular-nums outline-none ring-[3px] ring-primary-tint" />
    )
  }
  return (
    <button type="button" disabled={busy} onClick={() => { setV(String(Number(p.list_price ?? 0))); setEditing(true) }} aria-label={`${t("catalog.field.listPrice")}: ${p.title}`} className="inline-flex items-baseline gap-2 rounded-lg text-ink outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50">
      <Amount value={sale ? p.sale_price : p.list_price} currency={p.fixed_currency} className="!text-[13px]" />
      {sale ? <Amount value={p.list_price} currency={p.fixed_currency} className="!text-[13px] text-ink-2 line-through" /> : null}
    </button>
  )
}
