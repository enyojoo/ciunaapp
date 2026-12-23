"use client"
import * as React from "react"
import { ChevronDown, ChevronsUpDown, cn } from "@ciuna/ui-web"
import { Amount } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { ACTIONS, COLUMNS, type CatalogCtx } from "./registry"
import { Menu } from "@/components/menu"
import { isUserAmount, num, type Product } from "./shared"
import { AmountRange } from "./ui"
import { TableRow } from "@/components/record-table"

export type Sort = { id: string; dir: "asc" | "desc" } | null

const HIDE = { lg: "hidden lg:table-cell", xl: "hidden xl:table-cell", "2xl": "hidden 2xl:table-cell" } as const
const box = "size-[18px] cursor-pointer rounded-[5px] accent-[var(--primary)]"

export function ProductTable({ products, ctx, sort, onSort, selected, onSelect, onAction }: {
  products: Product[]
  ctx: CatalogCtx
  sort: Sort
  onSort: (id: string) => void
  selected: Set<string>
  onSelect: (ids: string[], on: boolean) => void
  onAction: (action: string, p: Product) => void
}) {
  const { t } = useT()
  const allOn = products.length > 0 && products.every((p) => selected.has(p.id))
  const someOn = !allOn && products.some((p) => selected.has(p.id))
  const th = "border-b border-hairline bg-background px-3.5 py-2.5 text-left text-xs font-semibold uppercase tracking-[.04em] text-ink-2"
  const td = "border-b border-hairline px-3.5 py-2.5 align-middle"
  const priceCell = (p: Product) => <InlinePrice p={p} busy={ctx.busy(p.id)} onSave={(v) => ctx.setPrice(p, v)} />
  const c: CatalogCtx = { ...ctx, price: priceCell }
  return (
    <div className="overflow-x-auto rounded-[20px] border border-hairline bg-white">
      <table className="w-full border-collapse text-[13px] font-medium leading-[18px]">
        <thead>
          <tr>
            <th scope="col" className={cn(th, "w-11 pr-0")}>
              <input type="checkbox" className={box} checked={allOn} ref={(el) => { if (el) el.indeterminate = someOn }} onChange={(e) => onSelect(products.map((p) => p.id), e.target.checked)} aria-label={t("catalog.select.all")} />
            </th>
            {COLUMNS.map((col) => {
              const on = sort?.id === col.id
              return (
                <th key={col.id} scope="col" aria-sort={on ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined} className={cn(th, col.hide && HIDE[col.hide], col.align === "right" && "text-right")}>
                  {col.sort ? (
                    <button type="button" onClick={() => onSort(col.id)} aria-label={t("catalog.sort.by", { column: col.label(c) })} className={cn("inline-flex items-center gap-1 rounded-md uppercase tracking-[.04em] outline-none hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50", on && "text-ink")}>
                      {col.label(c)}
                      {on ? <ChevronDown className={cn("size-3.5 transition-transform", sort!.dir === "asc" && "rotate-180")} aria-hidden /> : <ChevronsUpDown className="size-3.5 opacity-50" aria-hidden />}
                    </button>
                  ) : col.label(c)}
                </th>
              )
            })}
            <th scope="col" className={cn(th, "w-12")}><span className="sr-only">{t("catalog.row.actions")}</span></th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => {
            const on = selected.has(p.id)
            return (
              <TableRow key={p.id} onOpen={() => ctx.edit(p)} className={cn(on && "bg-primary-tint")}>
                <td className={cn(td, "pr-0")}>
                  <input type="checkbox" className={box} checked={on} onChange={(e) => onSelect([p.id], e.target.checked)} aria-label={t("catalog.select.row", { title: p.title })} />
                </td>
                {COLUMNS.map((col) => (
                  <td key={col.id} className={cn(td, col.hide && HIDE[col.hide], col.align === "right" && "whitespace-nowrap text-right tabular-nums", col.id === "title" && "w-full max-w-0 min-w-40 xl:min-w-56")}>{col.cell(p, c)}</td>
                ))}
                <td className={cn(td, "pl-0")}>
                  <Menu label={t("catalog.row.menu", { title: p.title })} items={ACTIONS.filter((a) => a.show(p, c)).map((a) => ({ id: a.id, label: a.label(t), icon: a.icon, tone: a.tone, onSelect: () => onAction(a.id, p) }))} />
                </td>
              </TableRow>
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
  if (isUserAmount(p)) return <AmountRange p={p} />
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
