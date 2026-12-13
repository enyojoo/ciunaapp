"use client"
import * as React from "react"
import { Copy, Plus, Trash2 } from "@ciuna/ui-web"
import { Button, Field, Input, Switch } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { DAY_KEYS, type Range, type Sched } from "./shared"

const ctl = "h-12 md:h-11"

/** Weekly hours, one card per day: the same look as the store hours on the Delivery and pickup page. Up to 3 ranges a day. */
export function HoursEditor({ value, onChange }: { value: Sched; onChange: (next: Sched) => void }) {
  const { t, locale } = useT()
  const dayName = (i: number) => new Date(2026, 9, 19 + i).toLocaleDateString(locale, { weekday: "long" })
  const set = (d: (typeof DAY_KEYS)[number], ranges: Range[]) => onChange({ ...value, [d]: ranges })
  const patch = (d: (typeof DAY_KEYS)[number], j: number, p: Partial<Range>) => set(d, value[d].map((x, k) => (k === j ? { ...x, ...p } : x)))
  const copyToOthers = (d: (typeof DAY_KEYS)[number]) => onChange(Object.fromEntries(DAY_KEYS.map((k) => [k, k === d ? value[d] : value[d].map((r) => ({ ...r }))])) as Sched)
  return (
    <div className="space-y-3">
      {DAY_KEYS.map((d, i) => (
        <div key={d} className="space-y-2 rounded-2xl border border-hairline p-3">
          <div className="flex min-h-12 items-center justify-between gap-3">
            <span className="text-[15px] font-semibold text-ink">{dayName(i)}</span>
            <span className="flex items-center gap-3 text-sm font-medium text-ink">
              {value[d].length === 0 ? <span className="text-muted">{t("pickup.hours.closed")}</span> : null}
              <Switch checked={value[d].length > 0} onCheckedChange={(v) => set(d, v ? [{ open: "10:00", close: "20:00" }] : [])} label={`${dayName(i)}: ${t("catalog.fulfilment.openDay")}`} />
            </span>
          </div>
          {value[d].map((r, j) => (
            <div key={j} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <Field label={t("catalog.fulfilment.openFrom")}><Input className={ctl} type="time" value={r.open} onChange={(e) => patch(d, j, { open: e.target.value })} /></Field>
              <Field label={t("catalog.fulfilment.openTo")}><Input className={ctl} type="time" value={r.close} onChange={(e) => patch(d, j, { close: e.target.value })} /></Field>
              <Button type="button" variant="ghost" className="h-12 text-destructive-text md:h-11" aria-label={t("action.remove")} onClick={() => set(d, value[d].filter((_, k) => k !== j))}><Trash2 /></Button>
            </div>
          ))}
          {value[d].length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {value[d].length < 3 ? <Button type="button" variant="secondary" className="h-12 md:h-11" onClick={() => set(d, [...value[d], { open: "18:00", close: "21:00" }])}><Plus />{t("catalog.fulfilment.addRange")}</Button> : null}
              <Button type="button" variant="ghost" className="h-12 md:h-11" onClick={() => copyToOthers(d)}><Copy />{t("pickup.hours.copy")}</Button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}
