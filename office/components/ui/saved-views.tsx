"use client"

import * as React from "react"
import { Bookmark, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { t } from "@/lib/i18n"

type View<T> = { name: string; filters: T }

/** Keeps a set of filters under a name, on this computer, to bring back in one click (design card Table). */
export function SavedViews<T extends Record<string, unknown>>({ name, current, onApply }: { name: string; current: T; onApply: (filters: T) => void }) {
  const key = `office_views_${name}`
  const [views, setViews] = React.useState<View<T>[]>([])
  const [label, setLabel] = React.useState("")

  React.useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(key) || "[]")
      setViews(Array.isArray(saved) ? saved : [])
    } catch {
      setViews([])
    }
  }, [key])

  const keep = (next: View<T>[]) => {
    setViews(next)
    window.localStorage.setItem(key, JSON.stringify(next))
  }
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const title = label.trim()
    if (!title) return
    keep([...views.filter((v) => v.name !== title), { name: title, filters: current }])
    setLabel("")
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Bookmark className="mr-1.5 size-4" aria-hidden />
          {t("Views")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {views.map((v) => (
          <div key={v.name} className="flex items-center gap-1">
            <DropdownMenuItem className="min-w-0 flex-1" onSelect={() => onApply(v.filters)}>
              <span className="break-words">{v.name}</span>
            </DropdownMenuItem>
            <DropdownMenuItem aria-label={t("Delete view {name}", { name: v.name })} onSelect={(e) => { e.preventDefault(); keep(views.filter((x) => x.name !== v.name)) }}>
              <Trash2 className="size-4" aria-hidden />
            </DropdownMenuItem>
          </div>
        ))}
        {views.length ? <DropdownMenuSeparator /> : null}
        {/* Keys stay in the field, so typing does not jump between menu items. */}
        <form onSubmit={save} onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation() }} className="flex gap-2 p-1">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder={t("Name these filters")} aria-label={t("Name these filters")} className="h-9" />
          <Button type="submit" size="sm" className="h-9" disabled={!label.trim()}>{t("Save")}</Button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
