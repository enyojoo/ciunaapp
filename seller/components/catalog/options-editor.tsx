"use client"
import * as React from "react"
import { Plus, Trash2 } from "@ciuna/ui-web"
import { Button, Input, Select, Switch, cn } from "@ciuna/ui-web"
import type { ProductOptionGroup } from "@ciuna/shared"
import { useT } from "@/lib/i18n"

/** Same limits as the API (api/lib/product-options.ts). */
const MAX_GROUPS = 10
const MAX_CHOICES = 30

export interface ChoiceDraft { id?: string; name: string; delta: string; available: boolean }
export interface GroupDraft { id?: string; name: string; required: boolean; max: number; choices: ChoiceDraft[] }

export const toDrafts = (options: ProductOptionGroup[] | null | undefined): GroupDraft[] =>
  (options ?? []).map((g) => ({ id: g.id, name: g.name, required: g.required, max: g.max, choices: g.choices.map((c) => ({ id: c.id, name: c.name, delta: c.priceDelta ? String(c.priceDelta) : "", available: c.available !== false })) }))

/** "", "50", "+50", "-20,5". NaN when it is not an amount with at most 2 decimals. */
const deltaOf = (raw: string) => {
  const s = raw.trim().replace(",", ".")
  if (!s) return 0
  return /^[+-]?\d+(\.\d{1,2})?$/.test(s) ? Number(s) : NaN
}

/** Ids are left out for new groups and choices: the server makes them. */
export const fromDrafts = (drafts: GroupDraft[]) =>
  drafts.map((g) => ({ ...(g.id ? { id: g.id } : {}), name: g.name.trim(), required: g.required, max: Math.min(g.max, g.choices.length), choices: g.choices.map((c) => ({ ...(c.id ? { id: c.id } : {}), name: c.name.trim(), priceDelta: deltaOf(c.delta), available: c.available })) }))

/** The i18n key of the first problem, or null. Mirrors parseOptions. */
export function optionsProblem(drafts: GroupDraft[], basePrice: number): string | null {
  if (drafts.some((g) => !g.name.trim() || g.choices.some((c) => !c.name.trim()))) return "catalog.options.error.name"
  if (drafts.some((g) => g.choices.some((c) => Number.isNaN(deltaOf(c.delta))))) return "catalog.options.error.price"
  if (!drafts.length || !(basePrice > 0)) return null
  // The cheapest possible selection must still cost something.
  const lowest = drafts.reduce((sum, g) => {
    const deltas = g.choices.map((c) => deltaOf(c.delta)).sort((a, b) => a - b)
    const cheap = deltas.slice(0, g.max).filter((d) => d < 0)
    const forced = g.required && !cheap.length ? deltas[0]! : 0
    return sum + cheap.reduce((a, b) => a + b, 0) + forced
  }, basePrice)
  return lowest > 0 ? null : "catalog.options.error.total"
}

const newChoice = (): ChoiceDraft => ({ name: "", delta: "", available: true })
const newGroup = (): GroupDraft => ({ name: "", required: false, max: 1, choices: [newChoice()] })

export function OptionsEditor({ value, onChange, symbol, error }: { value: GroupDraft[]; onChange: (v: GroupDraft[]) => void; symbol: string; error?: string | null }) {
  const { t } = useT()
  const setGroup = (i: number, patch: Partial<GroupDraft>) => onChange(value.map((g, j) => (j === i ? { ...g, ...patch } : g)))
  const setChoice = (i: number, k: number, patch: Partial<ChoiceDraft>) => setGroup(i, { choices: value[i]!.choices.map((c, j) => (j === k ? { ...c, ...patch } : c)) })
  const icon = "flex size-10 shrink-0 items-center justify-center rounded-full text-ink-2 outline-none hover:bg-plate-quiet hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40"
  return (
    <section aria-label={t("catalog.options.title")} className="space-y-2.5">
      <h2 className="px-4 text-xs font-semibold uppercase tracking-[.04em] text-ink-2">{t("catalog.options.title")}</h2>
      {value.map((g, i) => (
        <div key={g.id ?? i} className="overflow-hidden rounded-[20px] bg-white">
          <div className="flex items-center gap-2 p-4 pb-2">
            <Input className="h-12 min-w-0 flex-1" value={g.name} maxLength={60} aria-label={t("catalog.options.groupName")} placeholder={t("catalog.options.groupName")} onChange={(e) => setGroup(i, { name: e.target.value })} />
            <button type="button" className={icon} aria-label={t("catalog.options.removeGroup", { name: g.name || i + 1 })} onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="size-5" aria-hidden /></button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pb-3">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-ink">
              <Switch checked={g.required} onCheckedChange={(v) => setGroup(i, { required: v })} label={t("catalog.options.required")} />
              {t("catalog.options.required")}
            </span>
            <label className="flex items-center gap-2 text-sm font-semibold text-ink">
              {t("catalog.options.max")}
              <span className="w-20">
                <Select value={String(Math.min(g.max, g.choices.length))} onChange={(e) => setGroup(i, { max: Number(e.target.value) })}>
                  {g.choices.map((_, n) => <option key={n} value={n + 1}>{n + 1}</option>)}
                </Select>
              </span>
            </label>
          </div>
          <ul>
            {g.choices.map((c, k) => (
              <li key={c.id ?? k} className="flex flex-wrap items-center gap-2 border-t border-hairline px-4 py-3">
                <Input className="h-11 min-w-0 flex-[1_1_10rem]" value={c.name} maxLength={60} aria-label={t("catalog.options.choiceName")} placeholder={t("catalog.options.choiceName")} onChange={(e) => setChoice(i, k, { name: e.target.value })} />
                <div className="ml-auto flex items-center gap-2">
                  <label className="flex h-11 w-28 items-center gap-1.5 rounded-[14px] border border-input-edge bg-white px-3 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary-tint">
                    <span className="text-sm font-semibold text-ink-2" aria-hidden>{symbol}</span>
                    <input inputMode="decimal" value={c.delta} placeholder="0" aria-label={t("catalog.options.priceDelta")} onChange={(e) => setChoice(i, k, { delta: e.target.value })} className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-subtle" />
                  </label>
                  <Switch checked={c.available} onCheckedChange={(v) => setChoice(i, k, { available: v })} label={t("catalog.options.availableToggle", { name: c.name || k + 1 })} />
                  <button type="button" className={icon} disabled={g.choices.length === 1} aria-label={t("catalog.options.removeChoice", { name: c.name || k + 1 })} onClick={() => setGroup(i, { choices: g.choices.filter((_, j) => j !== k) })}><Trash2 className="size-4" aria-hidden /></button>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-hairline px-2 py-1.5">
            <Button type="button" variant="quiet" size="sm" disabled={g.choices.length >= MAX_CHOICES} onClick={() => setGroup(i, { choices: [...g.choices, newChoice()] })}><Plus />{t("catalog.options.addChoice")}</Button>
          </div>
        </div>
      ))}
      <Button type="button" variant="secondary" className={cn("w-full")} disabled={value.length >= MAX_GROUPS} onClick={() => onChange([...value, newGroup()])}><Plus />{t("catalog.options.addGroup")}</Button>
      {error ? <p role="alert" className="px-1 text-[13px] leading-[18px] text-destructive-text">{error}</p> : <p className="px-1 text-[13px] leading-[18px] text-ink-2">{t("catalog.options.hint")}</p>}
    </section>
  )
}
