"use client"
import * as React from "react"
import { Check, Search, Sheet } from "@ciuna/ui-web"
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

/** The sheet with a searchable list. Used by FlagSelect and by picker rows. */
export function PickerSheet({ open, onOpenChange, title, options, value, onPick, searchable }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; options: PickOption[]; value: string; onPick: (v: string) => void; searchable?: boolean }) {
  const { t } = useT()
  const [q, setQ] = React.useState("")
  React.useEffect(() => { if (!open) setQ("") }, [open])
  const list = React.useMemo(() => {
    const n = fold(q.trim())
    return options.filter((o) => !n || fold(`${o.label} ${o.hint ?? ""} ${o.value}`).includes(n))
  }, [q, options])
  const row = "relative flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-plate-quiet focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&+&]:before:absolute [&+&]:before:inset-x-4 [&+&]:before:top-0 [&+&]:before:h-px [&+&]:before:bg-hairline"
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
      <div className="px-4 pb-6">
        {searchable ?? options.length > 8 ? (
          <label className="mb-3 flex min-h-11 items-center gap-2 rounded-[14px] bg-plate-quiet px-3 focus-within:ring-2 focus-within:ring-ring">
            <Search className="size-[18px] text-ink-2" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("pick.search")} aria-label={t("pick.search")} autoCapitalize="none" autoCorrect="off" className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-subtle" />
          </label>
        ) : null}
        <div className="overflow-hidden rounded-[20px] bg-white" role="radiogroup" aria-label={title}>
          {list.map((o) => (
            <button key={o.value} type="button" role="radio" aria-checked={o.value === value} disabled={o.disabled} onClick={() => { onPick(o.value); onOpenChange(false) }} className={row}>
              {o.flag !== undefined ? <Flag code={o.flag ?? ""} /> : null}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-semibold leading-[22px]">{o.label}</span>
                {o.hint ? <span className="block truncate text-[13px] font-medium leading-[18px] text-ink-2">{o.hint}</span> : null}
              </span>
              {o.value === value ? <Check className="size-[18px] text-primary-text" aria-hidden /> : null}
            </button>
          ))}
        </div>
        {list.length === 0 ? <p className="py-4 text-center text-[13px] text-ink-2">{t("pick.none")}</p> : null}
      </div>
    </Sheet>
  )
}

/**
 * A form control that looks like a Select but shows the flag and opens a searchable sheet, as in the app's country and
 * currency pickers. It takes the id / aria props that Field passes to its child.
 */
export function FlagSelect({ value, onChange, options, title, disabled, searchable, className, id, ...aria }: { value: string; onChange: (v: string) => void; options: PickOption[]; title: string; disabled?: boolean; searchable?: boolean; className?: string; id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) {
  const [open, setOpen] = React.useState(false)
  const cur = options.find((o) => o.value === value)
  return (
    <>
      <button type="button" id={id} disabled={disabled} onClick={() => setOpen(true)} aria-haspopup="dialog" {...aria} className={cn("flex h-12 w-full items-center gap-2 rounded-[14px] border border-input-edge bg-white px-3.5 text-left text-base text-ink outline-none transition-shadow focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary-tint disabled:cursor-not-allowed disabled:bg-neutral-surface aria-[invalid=true]:border-destructive-text", className)}>
        {cur?.flag !== undefined ? <Flag code={cur.flag ?? ""} size={20} /> : null}
        <span className="min-w-0 flex-1 truncate">{cur?.label ?? value}{cur?.hint ? <span className="ml-2 text-ink-2">{cur.hint}</span> : null}</span>
        <Icon name="down" size={16} className="shrink-0 text-ink-2" />
      </button>
      <PickerSheet open={open} onOpenChange={setOpen} title={title} options={options} value={value} onPick={onChange} searchable={searchable} />
    </>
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

