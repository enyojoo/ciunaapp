"use client"

import { listDrafts, newDraftId, removeDraft, type Draft } from "@/components/catalog/draft"
import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Archive, Dots, Download, Package, Plus, Search, Truck, Upload, X } from "@ciuna/ui-web"
import { Banner, Button, Card, ConfirmDialog, EmptyState, Input, PageHeader, SidePanel, Skeleton, StatusBadge, Switch, Amount, cn, useToast } from "@ciuna/ui-web"
import { RequirePermission } from "@/components/no-access"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { useMedia } from "@/hooks/use-media"
import { categoriesFor, isUserAmount, PRODUCTS_KEY, type Product } from "@/components/catalog/shared"
import { ProductForm } from "@/components/catalog/product-form"
import { ProductTable, type Sort } from "@/components/catalog/product-table"
import { ACTIONS, COLUMNS, type CatalogCtx } from "@/components/catalog/registry"
import { Menu } from "@/components/menu"
import { exportProducts } from "@/components/catalog/export"
import { AmountRange, rowStatus, Thumb } from "@/components/catalog/ui"

type Filter = "all" | "live" | "review" | "out" | "drafts" | "archived"
type Resp = { products: Product[]; total: number }
type Job = { id: string; run: (p: Product) => Promise<unknown> }

const FILTERS: Filter[] = ["all", "live", "review", "out", "drafts", "archived"]
const patchOf = (p: Product, json: Record<string, unknown>) => api(`/api/merchant/products/${p.id}`, { method: "PATCH", json })

export default function CatalogPage() {
  return <RequirePermission permission="catalog"><React.Suspense fallback={null}><CatalogPageContent /></React.Suspense></RequirePermission>
}

function CatalogPageContent() {
  const { t, locale } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const router = useRouter()
  const params = useSearchParams()
  const { merchant } = useSeller()
  const wide = useMedia("(min-width: 768px)")
  const [text, setText] = React.useState(params.get("q") ?? "")
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [pending, setPending] = React.useState<Set<string>>(new Set())
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [confirm, setConfirm] = React.useState<{ ids: string[] } | null>(null)
  const [priceFor, setPriceFor] = React.useState<string[] | null>(null)
  const [pct, setPct] = React.useState("")
  // Unfinished edits kept by autosave, listed above the catalog so they can be picked up again.
  const [drafts, setDrafts] = React.useState<Draft[]>([])
  const [discard, setDiscard] = React.useState<string | null>(null)
  const loadDrafts = React.useCallback(() => listDrafts().then(setDrafts, () => {}), [])

  const pushed = React.useRef(false)
  // The view lives in the URL: filter, sort, search and the open editor are all linkable.
  const filter = (FILTERS.includes(params.get("filter") as Filter) ? params.get("filter") : "all") as Filter
  const sort: Sort = params.get("sort") ? { id: params.get("sort")!, dir: params.get("dir") === "desc" ? "desc" : "asc" } : null
  const editId = params.get("edit")
  const dupId = params.get("dup")
  const isNew = params.get("new") === "1"
  const draftId = params.get("draft")
  // Read again each time the editor closes: that is when a draft appears, changes or goes.
  React.useEffect(() => { if (!editId && !isNew && !dupId) void loadDrafts() }, [editId, isNew, dupId, loadDrafts])
  const setUrl = React.useCallback((change: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(change)) (v === null || v === "" ? next.delete(k) : next.set(k, v))
    const s = next.toString()
    const href = s ? `/catalog?${s}` : "/catalog"
    // Opening the sheet adds a history entry, so Back closes it (it is the whole screen on phones).
    const opening = ["edit", "dup", "new"].some((k) => change[k]) && !["edit", "dup", "new"].some((k) => params.get(k))
    if (opening) { pushed.current = true; router.push(href, { scroll: false }) }
    else router.replace(href, { scroll: false })
  }, [params, router])
  React.useEffect(() => {
    const id = setTimeout(() => { if ((params.get("q") ?? "") !== text.trim()) setUrl({ q: text.trim() || null }) }, 250)
    return () => clearTimeout(id)
  }, [text, params, setUrl])

  // One fetch of the whole catalog: the chips count from it and filtering is instant.
  const q = useQuery<Resp>(PRODUCTS_KEY, () => api<Resp>("/api/merchant/products?limit=200"))
  const all = q.data?.products ?? []
  const isFood = merchant?.service_line === "food"
  const canPublish = merchant?.status === "live"
  const needle = (params.get("q") ?? "").trim().toLowerCase()
  const categories = categoriesFor(merchant?.service_line)

  const match: Record<Filter, (p: Product) => boolean> = {
    all: (p) => p.status !== "archived",
    live: (p) => p.status === "live" && p.review_status !== "pending",
    review: (p) => p.status !== "archived" && p.review_status === "pending",
    out: (p) => p.sold_out && p.status !== "archived",
    drafts: (p) => p.status === "draft",
    archived: (p) => p.status === "archived",
  }
  const counts = Object.fromEntries(FILTERS.map((f) => [f, all.filter(match[f]).length])) as Record<Filter, number>
  const products = React.useMemo(() => {
    const list = all.filter((p) => match[filter](p) && (!needle || p.title.toLowerCase().includes(needle)))
    const col = COLUMNS.find((c) => c.id === sort?.id)
    if (col?.sort) list.sort((a, b) => col.sort!(a, b) * (sort!.dir === "asc" ? 1 : -1))
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, filter, needle, sort?.id, sort?.dir])
  const picked = all.filter((p) => selected.has(p.id))

  const onSort = (id: string) => {
    if (sort?.id !== id) setUrl({ sort: id, dir: "asc" })
    else if (sort.dir === "asc") setUrl({ sort: id, dir: "desc" })
    else setUrl({ sort: null, dir: null })
  }
  const select = (ids: string[], on: boolean) => setSelected((s) => { const n = new Set(s); for (const id of ids) (on ? n.add(id) : n.delete(id)); return n })

  /** Optimistic single-field change from the table (stock toggle, inline price). */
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

  /** Run one change over one or many products, four at a time, then say how many worked. */
  async function runJob(ids: string[], job: Job) {
    const items = all.filter((p) => ids.includes(p.id))
    if (!items.length) return
    setPending((s) => new Set([...s, ...ids]))
    let ok = 0
    let failed = 0
    let lastCode: string | undefined
    const queue = [...items]
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        try { await job.run(p); ok++ } catch (e) { failed++; lastCode = e instanceof ApiError ? e.code : undefined }
      }
    }))
    invalidate(PRODUCTS_KEY)
    await q.reload()
    setPending((s) => { const n = new Set(s); for (const id of ids) n.delete(id); return n })
    setSelected((s) => { const n = new Set(s); for (const p of items) n.delete(p.id); return n })
    if (failed === 0) toast.show(items.length === 1 ? t(`catalog.job.${job.id}`) : t("catalog.bulk.done", { count: ok }))
    else toast.show(items.length === 1 ? errText(lastCode) : t("catalog.bulk.partial", { ok, failed }), "error")
  }
  const jobs = {
    publish: { id: "publish", run: (p: Product) => patchOf(p, { status: "live" }) },
    draft: { id: "draft", run: (p: Product) => patchOf(p, { status: "draft" }) },
    restore: { id: "restore", run: (p: Product) => patchOf(p, { status: "draft" }) },
    archive: { id: "archive", run: (p: Product) => api(`/api/merchant/products/${p.id}`, { method: "DELETE" }) },
    inStock: { id: "inStock", run: (p: Product) => patchOf(p, { sold_out: false }) },
    outStock: { id: "outStock", run: (p: Product) => patchOf(p, { sold_out: true }) },
  } satisfies Record<string, Job>
  const category = (c: string): Job => ({ id: "category", run: (p) => patchOf(p, { category: c }) })
  const reprice = (percent: number): Job => ({
    id: "price",
    run: (p) => {
      const f = 1 + percent / 100
      const r = (n: number) => Math.round(n * 100) / 100
      return patchOf(p, { list_price: r(Number(p.list_price) * f), ...(p.sale_price && Number(p.sale_price) > 0 ? { sale_price: r(Number(p.sale_price) * f) } : {}) })
    },
  })

  const edit = (p: Product) => setUrl({ edit: p.id, new: null, dup: null })
  function onAction(action: string, p: Product) {
    if (action === "edit") edit(p)
    else if (action === "duplicate") setUrl({ dup: p.id, edit: null, new: null })
    else if (action === "archive") setConfirm({ ids: [p.id] })
    else void runJob([p.id], jobs[action as "publish" | "draft" | "restore"])
  }

  const ctx: CatalogCtx = { t, isFood, canPublish, locale, busy: (id) => pending.has(id), setStock, setPrice, edit, price: () => null }
  const addLabel = isFood ? t("catalog.action.addDish") : t("catalog.action.add")
  const firstLoad = q.loading && !q.data
  const nothingAtAll = !firstLoad && all.length === 0

  const editing = editId ? all.find((p) => p.id === editId) ?? null : null
  const seed = dupId ? all.find((p) => p.id === dupId) ?? null : null
  React.useEffect(() => { if (isNew && !draftId) setUrl({ draft: newDraftId() }) }, [isNew, draftId, setUrl])
  const editorOpen = (Boolean(editId) && Boolean(editing)) || isNew || (Boolean(dupId) && Boolean(seed))
  const closeEditor = () => {
    if (pushed.current) { pushed.current = false; router.back() }
    else setUrl({ edit: null, new: null, dup: null, draft: null })
  }
  const afterSave = () => { void q.reload(); closeEditor() }

  // A draft of a product that has since been archived or removed is not offered.
  const unfinished = drafts.flatMap((d) => {
    const of = d.product_id ? all.find((p) => p.id === d.product_id) : null
    if (d.product_id && (!of || of.status === "archived")) return []
    const title = String((d.form as { title?: unknown }).title ?? "").trim() || of?.title || ""
    return [{ id: d.id, product_id: d.product_id, title }]
  })
  const chipLabel: Record<Filter, string> = { all: t("catalog.tab.all"), live: t("catalog.tab.live"), review: t("catalog.chip.review"), out: t("catalog.chip.out"), drafts: t("catalog.chip.drafts"), archived: t("catalog.tab.archived") }
  const bulkBtn = "inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 px-3.5 text-sm font-semibold text-white outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50"

  return (
    <div className="mx-auto w-full">
      {/* Phone: large title with search and Add. From 768px the title row carries the search and the actions (no top bar). */}
      <div className="md:hidden">
        <PageHeader
          title={t("catalog.title")}
          action={
            <div className="flex items-center gap-2">
              <button type="button" aria-label={t("catalog.search")} aria-pressed={searchOpen} onClick={() => setSearchOpen((v) => !v)} className="flex size-10 items-center justify-center rounded-full bg-white text-ink shadow-raised outline-none focus-visible:ring-2 focus-visible:ring-ring"><Search className="size-5" aria-hidden /></button>
              <Button size="sm" onClick={() => setUrl({ new: "1", edit: null, dup: null })}><Plus />{t("catalog.action.addShort")}</Button>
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
        <label className="ml-4 flex h-10 min-w-0 max-w-[420px] flex-1 items-center gap-2 rounded-xl border border-hairline bg-white px-3 text-sm text-ink-2 focus-within:ring-[3px] focus-within:ring-ring/50">
          <Search className="size-4 shrink-0" aria-hidden />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("catalog.searchShort")} aria-label={t("catalog.search")} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-subtle" />
        </label>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="secondary" className="hidden lg:inline-flex" disabled={!products.length} onClick={() => exportProducts(products)}><Download />{t("catalog.action.export")}</Button>
          <Button asChild variant="secondary" className="hidden lg:inline-flex"><Link href="/catalog/import"><Upload />{t("catalog.action.importShort")}</Link></Button>
          <Button onClick={() => setUrl({ new: "1", edit: null, dup: null })}><Plus />{addLabel}</Button>
        </div>
      </div>

      {!canPublish && merchant ? <div className="mb-4"><Banner tone="neutral" title={t("catalog.form.publishLater")} /></div> : null}

      <div className="mb-3 flex flex-col items-start gap-2 lg:flex-row lg:items-center">
        <div className="flex w-full min-w-0 gap-2 lg:w-auto lg:flex-1 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={t("catalog.filter")}>
          {FILTERS.filter((f) => f !== "archived" || counts.archived > 0 || filter === "archived").map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setUrl({ filter: f === "all" ? null : f }); setSelected(new Set()) }} className={cn("inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", filter === f ? "border-ink bg-ink text-white" : "border-hairline bg-white text-ink hover:bg-plate-quiet")}>
              {chipLabel[f]}
              {f !== "drafts" || counts.drafts ? <span className="text-xs font-semibold opacity-70">{counts[f]}</span> : null}
            </button>
          ))}
        </div>
        <Link href="/settings?tab=business&section=fulfilment" className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-white px-3.5 text-sm font-semibold text-ink outline-none hover:bg-plate-quiet focus-visible:ring-[3px] focus-visible:ring-ring/50"><Truck className="size-4" aria-hidden />{t("catalog.link.fulfilment")}</Link>
      </div>

      {wide && picked.length ? (
        <div role="toolbar" aria-label={t("catalog.bulk.label")} className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-[20px] bg-ink px-4 py-2.5 text-white shadow-float">
          <span className="mr-1 text-sm font-semibold tabular-nums">{t("catalog.bulk.selected", { count: picked.length })}</span>
          <button type="button" className={bulkBtn} onClick={() => void runJob(picked.map((p) => p.id), jobs.inStock)}>{t("catalog.bulk.inStock")}</button>
          <button type="button" className={bulkBtn} onClick={() => void runJob(picked.map((p) => p.id), jobs.outStock)}>{t("catalog.bulk.outStock")}</button>
          {canPublish ? <button type="button" className={bulkBtn} onClick={() => void runJob(picked.map((p) => p.id), jobs.publish)}>{t("catalog.action.publish")}</button> : null}
          <button type="button" className={bulkBtn} onClick={() => void runJob(picked.map((p) => p.id), jobs.draft)}>{t("catalog.action.moveToDraft")}</button>
          <button type="button" className={bulkBtn} onClick={() => setConfirm({ ids: picked.map((p) => p.id) })}><Archive className="size-4" aria-hidden />{t("catalog.bulk.archive")}</button>
          <Menu label={t("catalog.more")} className={bulkBtn} trigger={<><Dots className="size-4" aria-hidden />{t("catalog.more")}</>} items={[
            ...categories.map((c) => ({ id: `cat-${c}`, label: t("catalog.bulk.moveTo", { category: t(`catalog.cat.${c}`) }), onSelect: () => void runJob(picked.map((p) => p.id), category(c)) })),
            { id: "price", label: t("catalog.bulk.price"), onSelect: () => { setPct(""); setPriceFor(picked.map((p) => p.id)) } },
            { id: "export", label: t("catalog.bulk.export"), icon: Download, onSelect: () => exportProducts(picked, "ciuna-products-selected.csv") },
          ]} />
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-white/80 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white"><X className="size-4" aria-hidden />{t("catalog.bulk.clear")}</button>
        </div>
      ) : null}

      {unfinished.length ? (
        <section aria-label={t("catalog.draft.section")} className="mb-3">
          <h2 className="px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2">{t("catalog.draft.section")}</h2>
          <ul className="overflow-hidden rounded-[20px] bg-white">
            {unfinished.map((d) => (
              <li key={d.id} className="flex min-h-14 flex-wrap items-center gap-2 px-4 py-2.5 [&+&]:border-t [&+&]:border-hairline">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-base font-semibold leading-[22px] text-ink">{d.title || t("catalog.draft.untitled")}</p>
                  <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t(d.product_id ? "catalog.draft.changes" : "catalog.draft.new")}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setUrl(d.product_id ? { edit: d.product_id, new: null, dup: null } : { new: "1", draft: d.id, edit: null, dup: null })}>{t("catalog.draft.continue")}</Button>
                <Button size="sm" variant="ghost" onClick={() => setDiscard(d.id)}>{t("catalog.draft.discard")}</Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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
            action={nothingAtAll ? <Button size="lg" onClick={() => setUrl({ new: "1", edit: null, dup: null })}><Plus />{addLabel}</Button> : undefined}
          />
        </Card>
      ) : (
        <>
          {/* Phone: grouped rows with a stock toggle and a row menu on every one. */}
          <ul className="overflow-hidden rounded-[20px] bg-white md:hidden">
            {products.map((p) => <PhoneRow key={p.id} p={p} ctx={ctx} onAction={onAction} />)}
          </ul>
          <div className="hidden md:block">
            <ProductTable products={products} ctx={ctx} sort={sort} onSort={onSort} selected={selected} onSelect={select} onAction={onAction} />
            <p className="mt-3 text-[13px] font-medium leading-[18px] text-ink-2">{t("catalog.table.count", { count: products.length })}</p>
          </div>
        </>
      )}

      {/* One form for adding and editing: wide slide-over on the right. */}
      <SidePanel
        open={editorOpen}
        onOpenChange={(o) => { if (!o) closeEditor() }}
        title={isNew || dupId ? addLabel : editing?.title ?? t("catalog.edit.title")}
        className="sm:max-w-[620px]"
        headerAction={editing && !isNew && !dupId ? <Link href={`/catalog/${editing.id}`} className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-semibold text-primary-text hover:underline">{t("catalog.panel.details")}</Link> : undefined}
      >
        {editorOpen && (!isNew || draftId) ? <ProductForm key={`${editId ?? ""}${dupId ?? ""}${isNew}${draftId ?? ""}`} product={isNew || dupId ? null : editing} seed={dupId ? seed : null} draftId={isNew ? draftId : null} embedded onSaved={afterSave} onArchived={afterSave} /> : null}
      </SidePanel>
      <ConfirmDialog open={Boolean(discard)} onOpenChange={(o) => { if (!o) setDiscard(null) }} title={t("catalog.discard.title")} description={t("catalog.discard.body")} confirmLabel={t("catalog.discard.confirm")} cancelLabel={t("catalog.discard.keep")} destructive onConfirm={() => { const d = discard; setDiscard(null); if (d && merchant) void removeDraft(merchant.id, d).then(loadDrafts) }} />
      <ConfirmDialog open={Boolean(confirm)} onOpenChange={(o) => { if (!o) setConfirm(null) }} title={t("catalog.bulk.archiveTitle", { count: confirm?.ids.length ?? 0 })} description={t("catalog.bulk.archiveBody")} confirmLabel={t("catalog.action.archive")} cancelLabel={t("action.cancel")} destructive onConfirm={() => { const ids = confirm?.ids ?? []; setConfirm(null); void runJob(ids, jobs.archive) }} />
      <ConfirmDialog open={Boolean(priceFor)} onOpenChange={(o) => { if (!o) setPriceFor(null) }} title={t("catalog.bulk.priceTitle", { count: priceFor?.length ?? 0 })} description={t("catalog.bulk.priceBody")} confirmLabel={t("catalog.bulk.apply")} cancelLabel={t("action.cancel")} onConfirm={() => {
        const n = Number(pct.trim().replace(",", "."))
        if (!Number.isFinite(n) || n === 0 || n <= -100 || n > 1000) { toast.show(t("catalog.bulk.priceInvalid"), "error"); return }
        const ids = priceFor ?? []
        setPriceFor(null)
        void runJob(ids.filter((id) => !all.some((p) => p.id === id && isUserAmount(p))), reprice(n))
      }}>
        <Input autoFocus inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} placeholder="-10" aria-label={t("catalog.bulk.priceLabel")} className="mt-3 h-12" />
      </ConfirmDialog>
    </div>
  )
}

function PhoneRow({ p, ctx, onAction }: { p: Product; ctx: CatalogCtx; onAction: (a: string, p: Product) => void }) {
  const { t } = ctx
  const sale = p.sale_price !== null && p.sale_price !== undefined && Number(p.sale_price) > 0
  const st = rowStatus(p)
  return (
    <li className="relative flex min-h-14 items-center gap-2 py-2.5 pl-4 pr-2 [&+&]:before:absolute [&+&]:before:inset-x-4 [&+&]:before:top-0 [&+&]:before:h-px [&+&]:before:bg-hairline">
      <Link href={`/catalog/${p.id}`} scroll={false} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); ctx.edit(p) }} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Thumb src={p.image_url} className="size-12" />
        <div className="min-w-0">
          <p className="min-w-0 break-words text-base font-semibold leading-[22px] text-ink">{p.title}</p>
          <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-medium leading-[18px] text-ink-2">
            {isUserAmount(p) ? <AmountRange p={p} /> : <Amount value={sale ? p.sale_price : p.list_price} currency={p.fixed_currency} className="!text-[13px]" />}
            {sale ? <Amount value={p.list_price} currency={p.fixed_currency} className="!text-[13px] line-through" /> : null}
          </p>
          {/* Under the name, so a long name has the width of the row. */}
          <StatusBadge status={st.status} label={t(st.key)} className="mt-1" />
        </div>
      </Link>
      {p.status !== "archived" ? <Switch checked={!p.sold_out} onCheckedChange={(v) => ctx.setStock(p, v)} disabled={ctx.busy(p.id)} label={t("catalog.stock.inStockToggle", { title: p.title })} /> : null}
      <Menu label={t("catalog.row.menu", { title: p.title })} items={ACTIONS.filter((a) => a.show(p, ctx)).map((a) => ({ id: a.id, label: a.label(t), icon: a.icon, tone: a.tone, onSelect: () => onAction(a.id, p) }))} />
    </li>
  )
}
