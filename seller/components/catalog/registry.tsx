import * as React from "react"
import { Archive, Bike, Copy, Download, Pencil, RotateCcw, Store, Undo2, Send } from "@ciuna/ui-web"
import { StatusBadge, Switch } from "@ciuna/ui-web"
import type { Product } from "./shared"
import { rowStatus, Thumb } from "./ui"

type T = (key: string, vars?: Record<string, string | number>) => string

/** Everything a column or action may need from the page. Add to this when a new column or action needs more. */
export interface CatalogCtx {
  t: T
  isFood: boolean
  canPublish: boolean
  locale: string
  busy: (id: string) => boolean
  setStock: (p: Product, inStock: boolean) => void
  setPrice: (p: Product, v: number) => void
  edit: (p: Product) => void
  /** Inline price editor, supplied by the table. */
  price: (p: Product) => React.ReactNode
}

const saleOf = (p: Product) => (p.sale_price !== null && p.sale_price !== undefined && Number(p.sale_price) > 0 ? Number(p.sale_price) : null)
const effective = (p: Product) => saleOf(p) ?? Number(p.list_price ?? p.funded_min ?? 0)
const STATUS_ORDER: Record<string, number> = { live: 0, "in review": 1, draft: 2, rejected: 3, archived: 4 }

/**
 * The table's columns. A column is one entry: label, optional sort, cell. Add a column here and it appears in the table;
 * `hide` keeps a column off narrow screens, `export` is the matching CSV value.
 */
export interface CatalogColumn {
  id: string
  label: (ctx: CatalogCtx) => string
  sort?: (a: Product, b: Product) => number
  align?: "right"
  hide?: "lg" | "xl" | "2xl"
  width?: string
  cell: (p: Product, ctx: CatalogCtx) => React.ReactNode
}

export const COLUMNS: CatalogColumn[] = [
  {
    id: "title",
    label: ({ t, isFood }) => t(isFood ? "catalog.col.dish" : "catalog.col.product"),
    sort: (a, b) => a.title.localeCompare(b.title),
    cell: (p, { edit }) => (
      <button type="button" onClick={() => edit(p)} className="flex w-full min-w-0 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Thumb src={p.image_url} className="size-10" />
        <span className="min-w-0">
          <span className="block min-w-0 break-words text-sm font-semibold text-ink">{p.title}</span>
          {p.short_description ? <span className="block min-w-0 break-words text-[13px] font-medium text-ink-2">{p.short_description}</span> : null}
        </span>
      </button>
    ),
  },
  { id: "category", label: ({ t }) => t("catalog.col.category"), hide: "lg", sort: (a, b) => a.category.localeCompare(b.category), cell: (p, { t }) => <span className="text-ink-2">{t(`catalog.cat.${p.category}`)}</span> },
  { id: "price", label: ({ t }) => t("catalog.col.price"), align: "right", sort: (a, b) => effective(a) - effective(b), cell: (p, { price }) => price(p) },
  {
    id: "stock",
    label: ({ t }) => t("catalog.col.stock"),
    sort: (a, b) => Number(a.sold_out) - Number(b.sold_out),
    cell: (p, { t, busy, setStock }) =>
      p.status === "archived" ? null : (
        <span className="flex items-center gap-2.5">
          <StockSwitch p={p} disabled={busy(p.id)} onChange={(v) => setStock(p, v)} label={t("catalog.stock.inStockToggle", { title: p.title })} />
          {p.stock_quantity !== null ? <span className="whitespace-nowrap text-[13px] font-medium tabular-nums text-ink-2">{t("catalog.stock.left", { count: p.stock_quantity })}</span> : null}
        </span>
      ),
  },
  {
    id: "mode",
    label: ({ t }) => t("catalog.col.fulfilment"),
    hide: "2xl",
    sort: (a, b) => a.fulfillment_mode.localeCompare(b.fulfillment_mode),
    cell: (p, { t }) => {
      const Icon = p.fulfillment_mode === "pickup" ? Store : p.fulfillment_mode === "digital" ? Download : Bike
      return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink-2"><Icon className="size-4" aria-hidden />{t(`catalog.mode.${p.fulfillment_mode}`)}</span>
    },
  },
  {
    id: "status",
    label: ({ t }) => t("catalog.col.status"),
    sort: (a, b) => (STATUS_ORDER[rowStatus(a).status] ?? 9) - (STATUS_ORDER[rowStatus(b).status] ?? 9),
    cell: (p, { t }) => {
      const st = rowStatus(p)
      return <span title={p.review_status === "rejected" && p.review_note ? p.review_note : undefined}><StatusBadge status={st.status} label={t(st.key)} /></span>
    },
  },
  {
    id: "updated",
    label: ({ t }) => t("catalog.col.updated"),
    hide: "2xl",
    sort: (a, b) => (a.updated_at ?? "").localeCompare(b.updated_at ?? ""),
    cell: (p, { locale }) => <span className="whitespace-nowrap text-ink-2">{p.updated_at ? new Date(p.updated_at).toLocaleDateString(locale, { day: "numeric", month: "short" }) : ""}</span>,
  },
]

function StockSwitch({ p, disabled, onChange, label }: { p: Product; disabled: boolean; onChange: (v: boolean) => void; label: string }) {
  return <Switch checked={!p.sold_out} onCheckedChange={onChange} disabled={disabled} label={label} />
}

/**
 * Row actions, shown in each row's menu. An action is one entry: when it applies, and what it does.
 * `run` receives the action runner from the page so one action works for a row and for a selection.
 */
export interface CatalogAction {
  id: string
  label: (t: T) => string
  icon: React.ElementType
  tone?: "danger"
  show: (p: Product, ctx: CatalogCtx) => boolean
}

export const ACTIONS: CatalogAction[] = [
  { id: "edit", label: (t) => t("catalog.row.edit"), icon: Pencil, show: () => true },
  { id: "duplicate", label: (t) => t("catalog.row.duplicate"), icon: Copy, show: () => true },
  { id: "publish", label: (t) => t("catalog.action.publish"), icon: Send, show: (p, c) => c.canPublish && p.status === "draft" },
  { id: "draft", label: (t) => t("catalog.action.moveToDraft"), icon: Undo2, show: (p) => p.status === "live" },
  { id: "restore", label: (t) => t("catalog.row.restore"), icon: RotateCcw, show: (p) => p.status === "archived" },
  { id: "archive", label: (t) => t("catalog.action.archive"), icon: Archive, tone: "danger", show: (p) => p.status !== "archived" },
]
