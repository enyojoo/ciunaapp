"use client"
import * as React from "react"
import { Check, Search } from "@ciuna/ui-web"
import { cn } from "@ciuna/ui-web"
import { Icon } from "@ciuna/ui-web"
import { Flag } from "@/components/region-language"
import { countryOptions, countryName } from "@/lib/countries"
import { currencyName, flagCountryForCurrency } from "@/lib/currency-flag"
import { useT } from "@/lib/i18n"

export interface PickOption { value: string; label: string; hint?: string; flag?: string | null; disabled?: boolean }

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/** The country list as picker options, flag first (same flags as the app). */
export function useCountryOptions(): PickOption[] {
  const { locale } = useT()
  return React.useMemo(() => countryOptions(locale).map((c) => ({ value: c.code, label: c.name, flag: c.code })), [locale])
}

/** Currency codes as picker options: flag, code, and the currency's name in the viewer's language. */
export function useCurrencyOptions(codes: readonly string[]): PickOption[] {
  const { locale } = useT()
  const key = codes.join(",")
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return React.useMemo(() => codes.map((c) => ({ value: c, label: c, hint: currencyName(c, locale), flag: flagCountryForCurrency(c) })), [key, locale])
}

/**
 * A form control that looks like a Select, shows the flag and opens a dropdown right under it, with a search box inside.
 * No overlay: the list sits on the page like a native select. It takes the id / aria props that Field passes to its child.
 */
export function FlagSelect({ value, onChange, options, title, disabled, searchable, short, placeholder, className, id, ...aria }: { /** Narrow control: show only the flag and code when closed; the list keeps the names. */ short?: boolean; placeholder?: string; value: string; onChange: (v: string) => void; options: PickOption[]; title: string; disabled?: boolean; searchable?: boolean; className?: string; id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) {
  const { t } = useT()
  const [open, setOpen] = React.useState(false)
  const [q, setQ] = React.useState("")
  const [active, setActive] = React.useState(0)
  const [box, setBox] = React.useState<{ left: number; width: number; top?: number; bottom?: number; max: number } | null>(null)
  const root = React.useRef<HTMLDivElement>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  const cur = options.find((o) => o.value === value)
  const withSearch = searchable ?? options.length > 6
  const list = React.useMemo(() => {
    const n = fold(q.trim())
    return options.filter((o) => !n || fold(`${o.label} ${o.hint ?? ""} ${o.value}`).includes(n))
  }, [q, options])

  // The list is fixed to the screen under the control (or above it when there is no room), so a rounded plate with overflow hidden cannot clip it.
  const place = React.useCallback(() => {
    const r = root.current?.getBoundingClientRect()
    if (!r) return
    const below = window.innerHeight - r.bottom - 12
    const above = r.top - 12
    const up = below < 280 && above > below
    // A narrow control still opens a list wide enough for the names.
    const width = Math.min(Math.max(r.width, 260), window.innerWidth - 24)
    const left = Math.max(12, Math.min(r.left, window.innerWidth - 12 - width))
    setBox(up ? { left, width, bottom: window.innerHeight - r.top + 6, max: Math.min(340, above) } : { left, width, top: r.bottom + 6, max: Math.min(340, below) })
  }, [])
  const show = () => {
    place()
    setQ("")
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    setOpen(true)
  }
  const close = () => setOpen(false)
  const pick = (v: string) => { onChange(v); close() }

  React.useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) close() }
    document.addEventListener("mousedown", down)
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)
    if (withSearch) input.current?.focus()
    return () => { document.removeEventListener("mousedown", down); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true) }
  }, [open, withSearch, place])
  React.useEffect(() => { setActive(0) }, [q])
  React.useEffect(() => { if (open) listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: "nearest" }) }, [open, active])

  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); close(); (root.current?.querySelector("button") as HTMLElement | null)?.focus() }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(list.length - 1, i + 1)) }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)) }
    else if (e.key === "Enter") { e.preventDefault(); const o = list[active]; if (o && !o.disabled) pick(o.value) }
    else if (e.key === "Tab") close()
  }

  return (
    <div ref={root} className="relative" onKeyDown={open ? key : undefined}>
      <button type="button" id={id} disabled={disabled} onClick={() => (open ? close() : show())} aria-haspopup="listbox" aria-expanded={open} {...aria} className={cn("flex h-12 w-full items-center gap-2 rounded-[14px] border border-input-edge bg-white px-3.5 text-left text-base text-ink outline-none transition-shadow focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary-tint disabled:cursor-not-allowed disabled:bg-neutral-surface aria-[invalid=true]:border-destructive-text", open && "border-primary ring-[3px] ring-primary-tint", className)}>
        {cur?.flag !== undefined ? <Flag code={cur.flag ?? ""} size={20} /> : null}
        <span className={cn("min-w-0 flex-1 break-words", !cur && placeholder && "text-subtle")}>{cur ? cur.label : placeholder ?? value}{cur?.hint && !short ? <span className="ml-2 text-ink-2">{cur.hint}</span> : null}</span>
        <Icon name="down" size={16} className={cn("shrink-0 text-ink-2 transition-transform", open && "rotate-180")} />
      </button>
      {open && box ? (
        <div style={{ position: "fixed", left: box.left, width: box.width, top: box.top, bottom: box.bottom }} className="z-[60] overflow-hidden rounded-[14px] border border-hairline bg-white shadow-float">
          {withSearch ? (
            <label className="flex min-h-11 items-center gap-2 border-b border-hairline px-3">
              <Search className="size-[18px] shrink-0 text-ink-2" aria-hidden />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("pick.search")} aria-label={title} autoCapitalize="none" autoCorrect="off" className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-subtle" />
            </label>
          ) : null}
          <div ref={listRef} role="listbox" aria-label={title} style={{ maxHeight: Math.max(120, (box?.max ?? 256) - (withSearch ? 45 : 0)) }} className="overflow-y-auto overscroll-contain py-1">
            {list.map((o, i) => (
              <button key={o.value} type="button" role="option" aria-selected={o.value === value} data-active={i === active} disabled={o.disabled} onMouseEnter={() => setActive(i)} onClick={() => pick(o.value)} className={cn("flex min-h-11 w-full items-center gap-2.5 px-3 py-1.5 text-left outline-none disabled:opacity-50", i === active && "bg-plate-quiet")}>
                {o.flag !== undefined ? <Flag code={o.flag ?? ""} size={20} /> : null}
                <span className="min-w-0 flex-1 break-words text-base text-ink"><span className="font-semibold">{o.label}</span>{o.hint ? <span className="ml-2 text-ink-2">{o.hint}</span> : null}</span>
                {o.value === value ? <Check className="size-[18px] shrink-0 text-primary-text" aria-hidden /> : null}
              </button>
            ))}
            {list.length === 0 ? <p className="px-3 py-4 text-center text-[13px] text-ink-2">{t("pick.none")}</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** Read-only: flag, then the name. For places that only show a country or currency. */
export function CountryLabel({ code, className }: { code: string; className?: string }) {
  const { locale } = useT()
  return <span className={cn("inline-flex items-center gap-2", className)}><Flag code={code} size={20} />{countryName(code, locale)}</span>
}
export function CurrencyLabel({ code, className }: { code: string; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1.5", className)}><Flag code={flagCountryForCurrency(code) ?? ""} size={16} />{code}</span>
}

