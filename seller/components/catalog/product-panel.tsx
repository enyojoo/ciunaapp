"use client"
import * as React from "react"
import Link from "next/link"
import { Plus } from "@ciuna/ui-web"
import { Button, Field, Input, useToast } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { invalidate } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { num, PRODUCTS_KEY, type Product } from "./shared"
import { currencySymbol, LangSegmented, PrefixField, Thumb } from "./ui"

const text = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? "" : String(Number(v)))

/**
 * The editor that sits beside the catalog table (340px panel on desktop, slide-over on tablet):
 * photo row, language tabs, name, price, Save draft and Publish. Everything else lives on the full editor.
 */
export function ProductPanel({ product, onSaved, embedded }: { product: Product; onSaved: (p: Product) => void; embedded?: boolean }) {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const { merchant } = useSeller()
  const defaultLang = merchant?.default_language ?? "en"
  const languages = React.useMemo(() => {
    const list = merchant?.languages?.length ? merchant.languages : [defaultLang]
    return list.includes(defaultLang) ? [defaultLang, ...list.filter((l) => l !== defaultLang)] : [defaultLang, ...list]
  }, [merchant?.languages, defaultLang])
  const canPublish = merchant?.status === "live"

  const [lang, setLang] = React.useState(defaultLang)
  const [title, setTitle] = React.useState(product.title)
  const [names, setNames] = React.useState<Record<string, string>>(() => Object.fromEntries(Object.entries(product.translations ?? {}).map(([l, v]) => [l, v?.title ?? ""])))
  const [price, setPrice] = React.useState(text(product.list_price))
  const [errs, setErrs] = React.useState<{ title?: string; price?: string }>({})
  const [busy, setBusy] = React.useState<"draft" | "live" | null>(null)
  const isDefault = lang === defaultLang
  const filled = Object.fromEntries(languages.map((l) => [l, l === defaultLang ? title.trim().length > 0 : Boolean(names[l]?.trim())]))
  const gallery = product.gallery ?? []

  async function save(status: "draft" | "live") {
    const e: typeof errs = {}
    if (title.trim().length < 2) e.title = t("errors.TITLE_REQUIRED")
    const list = num(price)
    if (!(list > 0)) e.price = t("errors.PRICE_REQUIRED")
    const sale = product.sale_price !== null && product.sale_price !== undefined ? Number(product.sale_price) : 0
    if (!e.price && sale > 0 && sale >= list) e.price = t("errors.SALE_PRICE_TOO_HIGH")
    setErrs(e)
    if (Object.keys(e).length) {
      setLang(defaultLang)
      toast.show(t("catalog.form.fixErrors"), "error")
      return
    }
    const translations: Record<string, { title: string; short_description: string; long_description: string }> = {}
    for (const l of languages) {
      if (l === defaultLang) continue
      const old = product.translations?.[l]
      const name = (names[l] ?? "").trim()
      if (name || old?.short_description || old?.long_description) translations[l] = { title: name, short_description: old?.short_description ?? "", long_description: old?.long_description ?? "" }
    }
    setBusy(status)
    try {
      const res = await api<{ product: Product }>(`/api/merchant/products/${product.id}`, { method: "PATCH", json: { title: title.trim(), list_price: list, translations, status } })
      invalidate(PRODUCTS_KEY)
      onSaved(res.product)
      toast.show(status === "live" ? t("catalog.toast.published") : t("catalog.toast.savedDraft"))
    } catch (err) {
      toast.show(errText(err instanceof ApiError ? err.code : undefined), "error")
    } finally {
      setBusy(null)
    }
  }

  const tile = "flex aspect-square items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-input-edge bg-plate-quiet text-subtle outline-none hover:bg-neutral-surface focus-visible:ring-[3px] focus-visible:ring-ring/50"
  const live = product.status === "live"
  const archived = product.status === "archived"
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {embedded ? null : (
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 break-words text-lg font-[650] leading-6 text-ink">{product.title}</h3>
          <Link href={`/catalog/${product.id}`} className="shrink-0 text-sm font-semibold text-primary-text hover:underline">{t("catalog.panel.details")}</Link>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Thumb src={product.image_url} className="rounded-[14px]" iconClass="size-6" />
        {gallery.slice(0, 1).map((u) => <Thumb key={u} src={u} className="rounded-[14px]" />)}
        {Array.from({ length: Math.max(0, 3 - 1 - Math.min(gallery.length, 1)) }).map((_, i) => (
          <Link key={i} href={`/catalog/${product.id}`} aria-label={t("catalog.photos.add")} className={tile}><Plus className="size-5" aria-hidden /></Link>
        ))}
      </div>
      {languages.length > 1 ? <LangSegmented languages={languages} defaultLanguage={defaultLang} active={lang} onChange={setLang} filled={filled} /> : null}
      <Field label={t("catalog.field.title")} required={isDefault} error={isDefault ? errs.title : null}>
        <Input value={isDefault ? title : names[lang] ?? ""} maxLength={120} onChange={(e) => (isDefault ? setTitle(e.target.value) : setNames((n) => ({ ...n, [lang]: e.target.value })))} />
      </Field>
      <PrefixField label={t("catalog.field.listPrice")} prefix={currencySymbol(product.fixed_currency)} value={price} onChange={setPrice} error={errs.price} required />
      <div className="flex-1" />
      {archived ? <p className="text-center text-[13px] leading-[18px] text-ink-2">{t("catalog.status.archived")}</p> : <>
      {!canPublish ? <p className="text-center text-[13px] leading-[18px] text-ink-2">{t("catalog.form.publishLater")}</p> : null}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" busy={busy === "draft"} disabled={busy !== null} onClick={() => void save("draft")}>
          {live ? t("catalog.action.moveToDraft") : t("catalog.action.saveDraft")}
        </Button>
        <Button type="button" className="flex-1" busy={busy === "live"} disabled={busy !== null || !canPublish} onClick={() => void save("live")}>
          {live ? t("catalog.action.saveChanges") : t("catalog.action.publish")}
        </Button>
      </div>
      </>}
    </div>
  )
}
