"use client"
import * as React from "react"
import { Copy, Plus, Trash2 } from "@ciuna/ui-web"
import { Button, Field, Input, Switch } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { DAY_KEYS, type Range, type Sched } from "./shared"

const ctl = "h-12 md:h-11"

/** Weekly hours as design DAY rows: day, the hours (or Closed) and a switch; an open day lists its ranges below (up to 3). Shared by the page and the pickup point editor. */
export function HoursEditor({ value, onChange }: { value: Sched; onChange: (next: Sched) => void }) {
  const { t, locale } = useT()
  const dayName = (i: number) => new Date(2026, 9, 19 + i).toLocaleDateString(locale, { weekday: "long" })
  const set = (d: (typeof DAY_KEYS)[number], ranges: Range[]) => onChange({ ...value, [d]: ranges })
  const patch = (d: (typeof DAY_KEYS)[number], j: number, p: Partial<Range>) => set(d, value[d].map((x, k) => (k === j ? { ...x, ...p } : x)))
  const copyToOthers = (d: (typeof DAY_KEYS)[number]) => onChange(Object.fromEntries(DAY_KEYS.map((k) => [k, k === d ? value[d] : value[d].map((r) => ({ ...r }))])) as Sched)
  return (
    <div className="divide-y divide-hairline overflow-hidden rounded-[20px] border border-hairline bg-white">
      {DAY_KEYS.map((d, i) => (
        <div key={d}>
          <div className="flex min-h-12 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1 text-[15px] font-semibold capitalize text-ink">{dayName(i)}</span>
            <span className={`text-[13px] font-medium ${value[d].length ? "text-ink" : "text-ink-2"}`}>{value[d].length ? value[d].map((r) => `${r.open}–${r.close}`).join(", ") : t("pickup.hours.closed")}</span>
            <Switch checked={value[d].length > 0} onCheckedChange={(v) => set(d, v ? [{ open: "10:00", close: "20:00" }] : [])} label={`${dayName(i)}: ${t("catalog.fulfilment.openDay")}`} />
          </div>
          {value[d].length > 0 ? (
            <div className="space-y-2 px-4 pb-3">
              {value[d].map((r, j) => (
                <div key={j} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 sm:gap-3">
                  <Field label={t("catalog.fulfilment.openFrom")}><Input className={ctl} type="time" value={r.open} onChange={(e) => patch(d, j, { open: e.target.value })} /></Field>
                  <Field label={t("catalog.fulfilment.openTo")}><Input className={ctl} type="time" value={r.close} onChange={(e) => patch(d, j, { close: e.target.value })} /></Field>
                  <Button type="button" variant="ghost" className="h-12 px-2 text-destructive-text md:h-11" aria-label={t("action.remove")} onClick={() => set(d, value[d].filter((_, k) => k !== j))}><Trash2 /></Button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                {value[d].length < 3 ? <Button type="button" size="sm" variant="secondary" onClick={() => set(d, [...value[d], { open: "18:00", close: "21:00" }])}><Plus />{t("catalog.fulfilment.addRange")}</Button> : null}
                <Button type="button" size="sm" variant="ghost" onClick={() => copyToOthers(d)}><Copy />{t("pickup.hours.copy")}</Button>
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}
