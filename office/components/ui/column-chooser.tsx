"use client"

import * as React from "react"
import { Columns3, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { t } from "@/lib/i18n"

/**
 * Lets staff hide columns of one table. The choice is kept on this computer, by column name, so it survives columns
 * being added. The first named column says what the row is and always stays.
 */
export function ColumnChooser({ name, table, exportable }: { name: string; table: React.RefObject<HTMLTableElement | null>; /** Adds a CSV export of the rows on screen. */ exportable?: boolean }) {
  const id = React.useId().replace(/:/g, "")
  const key = `office_columns_${name}`
  const [columns, setColumns] = React.useState<{ index: number; label: string }[]>([])
  const [hidden, setHidden] = React.useState<string[]>([])

  React.useEffect(() => {
    try {
      setHidden(JSON.parse(window.localStorage.getItem(key) || "[]"))
    } catch {
      setHidden([])
    }
  }, [key])

  // Headers can change with loading and language, so they are read after each render.
  React.useEffect(() => {
    const el = table.current
    if (!el) return
    el.setAttribute("data-columns", id)
    const next = Array.from(el.querySelectorAll("thead tr:first-child > th"))
      .map((th, i) => ({ index: i + 1, label: (th.textContent || "").trim() }))
      .filter((c) => c.label)
    setColumns((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next))
  })

  const optional = columns.slice(1)
  const css = optional
    .filter((c) => hidden.includes(c.label))
    .map((c) => `table[data-columns="${id}"] tr > :nth-child(${c.index}):not([colspan]) { display: none }`)
    .join("\n")

  const toggle = (label: string, show: boolean) => {
    const next = show ? hidden.filter((h) => h !== label) : [...hidden, label]
    setHidden(next)
    window.localStorage.setItem(key, JSON.stringify(next))
  }

  if (!optional.length) return null

  // The rows and columns on screen, as a spreadsheet file. A cell starting like a formula is quoted so it cannot run.
  const download = () => {
    const el = table.current
    if (!el) return
    const cell = (c: Element) => {
      const text = (c as HTMLElement).innerText.replace(/\s+/g, " ").trim()
      return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`
    }
    const named = new Set(columns.map((c) => c.index - 1))
    const csv = Array.from(el.querySelectorAll("tr"))
      .map((tr) => Array.from(tr.children).filter((c, i) => named.has(i) && getComputedStyle(c).display !== "none").map(cell).join(","))
      .filter(Boolean)
      .join("\n")
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${name}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="flex justify-end gap-2 pb-2 [[data-slot=card]_&]:px-3 [[data-slot=card]_&]:pt-3">
      {css ? <style>{css}</style> : null}
      {exportable ? (
        <Button variant="outline" size="sm" onClick={download}>
          <Download className="mr-1.5 size-4" aria-hidden />
          {t("Export CSV")}
        </Button>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            <Columns3 className="mr-1.5 size-4" aria-hidden />
            {t("Columns")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {optional.map((c) => (
            <DropdownMenuCheckboxItem key={c.label} checked={!hidden.includes(c.label)} onCheckedChange={(v) => toggle(c.label, Boolean(v))} onSelect={(e) => e.preventDefault()}>
              {c.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
