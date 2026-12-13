"use client"
import * as React from "react"
import { Button, Chip, Icon, Input } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"

export const MAX_CITIES = 20

/** City chips with remove, an input and an Add button (Enter adds). Used for service cities and where an expert meets in person. */
export function CityChips({ value, onChange, disabled, label, max = MAX_CITIES }: { value: string[]; onChange: (next: string[]) => void; disabled?: boolean; label: string; max?: number }) {
  const { t } = useT()
  const [text, setText] = React.useState("")
  const [err, setErr] = React.useState<string | null>(null)
  const full = value.length >= max

  function add() {
    const city = text.trim().replace(/\s+/g, " ")
    if (!city) return
    if (city.length < 2 || city.length > 60) { setErr(t("serve.invalid")); return }
    setErr(null)
    if (!value.some((c) => c.toLowerCase() === city.toLowerCase()) && !full) onChange([...value, city])
    setText("")
  }

  return (
    <div className="flex flex-col gap-3">
      {value.length ? (
        <div className="flex flex-wrap gap-2" role="list" aria-label={label}>
          {value.map((c) => (
            <span key={c} role="listitem">
              <Chip tone="neutral" className="min-h-9 bg-plate-quiet px-3.5 text-sm text-ink" onRemove={disabled ? undefined : () => onChange(value.filter((x) => x !== c))} removeLabel={t("serve.remove", { city: c })}>
                <Icon name="pin" size={14} />{c}
              </Chip>
            </span>
          ))}
        </div>
      ) : null}
      {!disabled ? (
        <div className="flex gap-2">
          <Input
            aria-label={label}
            className="min-w-0 flex-1"
            value={text}
            maxLength={60}
            disabled={full}
            placeholder={t("serve.placeholder")}
            onChange={(e) => { setText(e.target.value); setErr(null) }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add() } }}
          />
          <Button type="button" variant="secondary" className="shrink-0" onClick={add} disabled={full || !text.trim()}>{t("serve.add")}</Button>
        </div>
      ) : null}
      {err ? <p role="alert" className="text-[13px] font-medium leading-[18px] text-destructive-text">{err}</p> : null}
      <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("serve.count", { n: value.length, max })}</p>
    </div>
  )
}
