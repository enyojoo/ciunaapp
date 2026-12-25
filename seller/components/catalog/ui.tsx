"use client"
import * as React from "react"
import { Package } from "@ciuna/ui-web"
import { LANGUAGE_LABELS, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import type { Product } from "./shared"
import { formatMoneyDisplay } from "@ciuna/shared"

/** The one status word a row shows: review state wins over the publish state (Live, In review, Draft, Rejected). */
export function rowStatus(p: Pick<Product, "status" | "review_status">): { status: string; key: string } {
  if (p.status === "archived") return { status: "archived", key: "catalog.status.archived" }
  if (p.review_status === "rejected") return { status: "rejected", key: "catalog.status.rejected" }
  if (p.review_status === "pending") return { status: "in review", key: "catalog.status.review" }
  return { status: p.status, key: `catalog.status.${p.status}` }
}

/** Currency symbol for a field prefix (₽, $, €). Falls back to the code. */
export function currencySymbol(code: string | null | undefined): string {
  if (!code) return ""
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? code
  } catch {
    return code
  }
}

/** "₽100 to ₽5,000" for items where the customer enters the amount. */
export function AmountRange({ p }: { p: Pick<Product, "funded_min" | "funded_max" | "fixed_currency" | "default_input_currency"> }) {
  const { t } = useT()
  const money = (v: number | string | null | undefined) => formatMoneyDisplay(Number(v ?? 0), p.default_input_currency ?? p.fixed_currency)
  return <span className="whitespace-nowrap tabular-nums">{t("catalog.price.range", { min: money(p.funded_min), max: money(p.funded_max) })}</span>
}

/** Square product image on a quiet tile; the box icon when there is no photo. */
export function Thumb({ src, className, iconClass = "size-5", icon: Glyph = Package }: { src: string | null | undefined; className?: string; iconClass?: string; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <div className={cn("shrink-0 overflow-hidden rounded-[12px] bg-plate-quiet", className)}>
      {src ? <img src={src} alt="" className="aspect-square size-full object-cover" /> : <div className="flex aspect-square size-full items-center justify-center text-ink-2"><Glyph className={iconClass} aria-hidden /></div>}
    </div>
  )
}

/** Language switch as a segmented control (the design's Segmented). A dot marks a language that has a name filled in. */
export function LangSegmented({ languages, defaultLanguage, active, onChange, filled }: { languages: string[]; defaultLanguage: string; active: string; onChange: (l: string) => void; filled?: Record<string, boolean> }) {
  const { t } = useT()
  return (
    <div role="tablist" aria-label={t("catalog.lang.label")} className="flex gap-0.5 overflow-x-auto rounded-[14px] bg-plate-quiet p-[3px] [scrollbar-width:none]">
      {languages.map((l) => {
        const on = l === active
        return (
          <button key={l} type="button" role="tab" aria-selected={on} onClick={() => onChange(l)} className={cn("flex min-h-[38px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-[11px] px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", on ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,22,28,.12)]" : "text-ink-2 hover:text-ink")}>
            {LANGUAGE_LABELS[l] ?? l}
            {l !== defaultLanguage && filled?.[l] ? <span aria-hidden className="size-1.5 rounded-full bg-success" /> : null}
          </button>
        )
      })}
    </div>
  )
}

/** Label above, a bordered box with a currency prefix, then the input (the design's Field with prefix). */
export function PrefixField({ label, prefix, hint, error, value, onChange, inputMode = "decimal", required }: { label: string; prefix: string; hint?: string; error?: string | null; value: string; onChange: (v: string) => void; inputMode?: "decimal" | "numeric"; required?: boolean }) {
  const id = React.useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold leading-[18px] text-ink">{label}</label>
      <div className={cn("flex h-12 items-center gap-2 rounded-[14px] border bg-white px-3.5 transition-shadow focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary-tint", error ? "border-destructive-text" : "border-input-edge")}>
        <span className="font-semibold text-ink" aria-hidden>{prefix}</span>
        <input id={id} inputMode={inputMode} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-required={required || undefined} className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-subtle" />
      </div>
      {error ? <p role="alert" className="mt-1.5 text-[13px] leading-[18px] text-destructive-text">{error}</p> : hint ? <p className="mt-1.5 text-[13px] leading-[18px] text-ink-2">{hint}</p> : null}
    </div>
  )
}
