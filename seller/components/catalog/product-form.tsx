"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Archive, Bike, Store, Download } from "@ciuna/ui-web"
import { Banner, Button, ConfirmDialog, Field, Input, Select, Switch, Textarea, cn, useToast } from "@ciuna/ui-web"
import { FlagSelect, useCurrencyOptions } from "@/components/flag-select"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { ImageUpload } from "@/components/image-upload"
import { CURRENCIES } from "./csv"
import { HUB_PRODUCT_MAIN_CATEGORIES } from "@ciuna/shared"
import { categoriesFor, num, PRODUCTS_KEY, type FulfillmentData, type Product } from "./shared"
import { currencySymbol, LangSegmented, PrefixField } from "./ui"

type Tr = { title: string; short: string; long: string }
interface FormState {
  title: string
  short: string
  long: string
  category: string
  /** Where the product shows in the customer app (meal type or aisle). Empty until chosen. */
  appCategory: string
  image: string | null
  gallery: string[]
  list: string
  sale: string
  currency: string
  unlimited: boolean
  stock: string
  soldOut: boolean
  mode: "delivery" | "pickup" | "digital"
  tr: Record<string, Tr>
}
type Errs = Partial<Record<"title" | "list" | "sale" | "stock", string>>

const ctl = "h-12"
const priceText = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? "" : String(Number(v)))

function initial(p: Product | null, currency: string, category: string, canPublish: boolean): FormState {
  const tr: Record<string, Tr> = {}
  for (const [l, v] of Object.entries(p?.translations ?? {})) tr[l] = { title: v?.title ?? "", short: v?.short_description ?? "", long: v?.long_description ?? "" }
  return {
    title: p?.title ?? "",
    short: p?.short_description ?? "",
    long: p?.long_description ?? "",
    category: p?.category ?? category,
    appCategory: p?.main_category ?? "",
    image: p?.image_url ?? null,
    gallery: p?.gallery ?? [],
    list: priceText(p?.list_price),
    sale: priceText(p?.sale_price),
    currency: p?.fixed_currency ?? currency,
    unlimited: p ? p.stock_quantity === null : true,
    stock: p?.stock_quantity != null ? String(p.stock_quantity) : "",
    soldOut: p?.sold_out ?? false,
    mode: p?.fulfillment_mode ?? "delivery",
    tr,
  }
}

export interface ProductFormProps {
  product: Product | null
  /** Start a new product from this one (Duplicate): same fields, saved as a new draft. */
  seed?: Product | null
  /** Inside the catalog slide-over: one column, and saving hands control back instead of navigating. */
  embedded?: boolean
  onSaved?: (p: Product) => void
  onArchived?: () => void
  onDirtyChange?: (dirty: boolean) => void
}

export function ProductForm({ product, seed = null, embedded, onSaved, onArchived, onDirtyChange }: ProductFormProps) {
  const { t } = useT()
  const errText = useErrorText()
  const router = useRouter()
  const toast = useToast()
  const { merchant } = useSeller()
  const defaultLang = merchant?.default_language ?? "en"
  const languages = React.useMemo(() => {
    const list = merchant?.languages?.length ? merchant.languages : [defaultLang]
    return list.includes(defaultLang) ? [defaultLang, ...list.filter((l) => l !== defaultLang)] : [defaultLang, ...list]
  }, [merchant?.languages, defaultLang])
  const categories = categoriesFor(merchant?.service_line)
  const appCategories = merchant?.service_line ? HUB_PRODUCT_MAIN_CATEGORIES[merchant.service_line] : []
  const currency = merchant?.default_currency ?? "USD"

  const [form, setForm] = React.useState<FormState>(() => {
    const f = initial(product ?? seed, currency, categories[0] ?? "", merchant?.status === "live")
    return seed && !product ? { ...f, title: `${f.title} ${t("catalog.copySuffix")}`.trim(), soldOut: false } : f
  })
  const currencyOpts = useCurrencyOptions(CURRENCIES.includes(form.currency) ? CURRENCIES : [form.currency, ...CURRENCIES])
  const [saved, setSaved] = React.useState(() => JSON.stringify(form))
  const [current, setCurrent] = React.useState<Product | null>(product)
  const [lang, setLang] = React.useState(defaultLang)
  const [errs, setErrs] = React.useState<Errs>({})
  const [serverError, setServerError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState<"draft" | "live" | null>(null)
  const [archiveOpen, setArchiveOpen] = React.useState(false)
  const [archiving, setArchiving] = React.useState(false)

  // The session may arrive after first paint: fill in the default category and currency for new products.
  React.useEffect(() => {
    if (current) return
    setForm((f) => {
      const next = { ...f, category: f.category || categories[0] || "", currency: f.currency || currency }
      setSaved((s) => (s === JSON.stringify(f) ? JSON.stringify(next) : s))
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchant?.id, merchant?.service_line])

  const dirty = JSON.stringify(form) !== saved
  React.useEffect(() => { onDirtyChange?.(dirty) }, [dirty, onDirtyChange])
  React.useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = "" }
    window.addEventListener("beforeunload", h)
    return () => window.removeEventListener("beforeunload", h)
  }, [dirty])

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))
  const isDefault = lang === defaultLang
  const trOf = (l: string): Tr => form.tr[l] ?? { title: "", short: "", long: "" }
  const setTr = (k: keyof Tr, v: string) => setForm((f) => ({ ...f, tr: { ...f.tr, [lang]: { ...(f.tr[lang] ?? { title: "", short: "", long: "" }), [k]: v } } }))
  const view = isDefault ? { title: form.title, short: form.short, long: form.long } : trOf(lang)
  const edit = (k: keyof Tr, v: string) => (isDefault ? set(k, v) : setTr(k, v))
  const filled = Object.fromEntries(languages.map((l) => [l, l === defaultLang ? form.title.trim().length > 0 : Boolean(form.tr[l]?.title?.trim())]))

  const needsFulfillment = form.mode !== "digital"
  const ful = useQuery<FulfillmentData>(needsFulfillment ? "fulfillment" : null, () => api<FulfillmentData>("/api/merchant/fulfillment"))
  const fulMissing = needsFulfillment && ful.data
    ? form.mode === "pickup" ? !ful.data.pickup.location : !ful.data.zones.some((z) => z.active)
    : false

  const canPublish = merchant?.status === "live"

  function validate(): Errs {
    const e: Errs = {}
    if (form.title.trim().length < 2) e.title = t("errors.TITLE_REQUIRED")
    const list = num(form.list)
    if (!(list > 0)) e.list = t("errors.PRICE_REQUIRED")
    if (form.sale.trim()) {
      const sale = num(form.sale)
      if (!(sale > 0) || (list > 0 && sale >= list)) e.sale = t("errors.SALE_PRICE_TOO_HIGH")
    }
    if (!form.unlimited) {
      const n = form.stock.trim()
      if (!/^\d+$/.test(n) || Number(n) >= 1_000_000) e.stock = t("errors.INVALID_STOCK")
    }
    return e
  }

  async function save(status: "draft" | "live") {
    setServerError(null)
    const e = validate()
    setErrs(e)
    if (Object.keys(e).length) {
      setLang(defaultLang)
      toast.show(t("catalog.form.fixErrors"), "error")
      return
    }
    const translations: Record<string, { title: string; short_description: string; long_description: string }> = {}
    for (const l of languages) {
      const v = form.tr[l]
      if (l === defaultLang || !v) continue
      if (v.title.trim() || v.short.trim() || v.long.trim()) translations[l] = { title: v.title.trim(), short_description: v.short.trim(), long_description: v.long.trim() }
    }
    const body = {
      title: form.title.trim(),
      short_description: form.short.trim(),
      long_description: form.long.trim(),
      ...(form.category ? { category: form.category } : {}),
      ...(form.appCategory || current?.main_category ? { main_category: form.appCategory || null } : {}),
      list_price: num(form.list),
      sale_price: form.sale.trim() ? num(form.sale) : null,
      fixed_currency: form.currency,
      stock_quantity: form.unlimited ? null : Number(form.stock),
      sold_out: form.soldOut,
      fulfillment_mode: form.mode,
      image_url: form.image,
      gallery: form.gallery,
      translations,
      status,
    }
    setBusy(status)
    try {
      const res = current
        ? await api<{ product: Product }>(`/api/merchant/products/${current.id}`, { method: "PATCH", json: body })
        : await api<{ product: Product }>("/api/merchant/products", { method: "POST", json: body })
      invalidate(PRODUCTS_KEY)
      setSaved(JSON.stringify(form))
      setCurrent(res.product)
      toast.show(status === "live" ? t("catalog.toast.published") : t("catalog.toast.savedDraft"))
      // Let the saved-state commit before navigating so the unload guard stays quiet.
      if (onSaved) setTimeout(() => onSaved(res.product), 0)
      else setTimeout(() => router.push("/catalog"), 0)
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined
      setServerError(errText(code))
    } finally {
      setBusy(null)
    }
  }

  async function archive() {
    if (!current) return
    setArchiving(true)
    try {
      await api(`/api/merchant/products/${current.id}`, { method: "DELETE" })
      invalidate(PRODUCTS_KEY)
      setSaved(JSON.stringify(form))
      toast.show(t("catalog.toast.archived"))
      if (onArchived) setTimeout(onArchived, 0)
      else setTimeout(() => router.push("/catalog"), 0)
    } catch (err) {
      setArchiveOpen(false)
      setServerError(errText(err instanceof ApiError ? err.code : undefined))
    } finally {
      setArchiving(false)
    }
  }

  const addGallery = (url: string | null) => { if (url) set("gallery", [...form.gallery, url].slice(0, 8)) }
  const modes: Array<{ v: FormState["mode"]; label: string; icon: React.ReactNode }> = [
    { v: "delivery", label: t("catalog.mode.delivery"), icon: <Bike className="size-4" /> },
    { v: "pickup", label: t("catalog.mode.pickup"), icon: <Store className="size-4" /> },
    { v: "digital", label: t("catalog.mode.digital"), icon: <Download className="size-4" /> },
  ]
  const status = current?.status ?? "draft"
  const live = status === "live"
  // The design's inset group: one white plate of rows, hairlines between them.
  const plate = "overflow-hidden rounded-[20px] bg-white"
  const row = "flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 [&+&]:border-t [&+&]:border-hairline"
  const groupTitle = "px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2"

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(live && canPublish ? "live" : "draft") }} className="space-y-4" noValidate>
      {serverError ? <Banner tone="destructive" title={serverError} /> : null}
      {current?.review_status === "rejected" ? <Banner tone="destructive" title={t("catalog.review.rejected", { note: current.review_note ?? "" })} /> : current?.review_status === "pending" ? <Banner tone="warning" title={t("catalog.review.pending")} /> : null}

      <div className={cn("grid grid-cols-1 gap-4", !embedded && "lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start")}>
        <div className="space-y-3.5">
          {/* Photos first: the main photo, then more, in one row of squares. */}
          <section aria-label={t("catalog.section.photos")}>
            <div className="grid grid-cols-4 gap-2">
              <ImageUpload compact value={form.image} onChange={(u) => set("image", u)} folder="products" label={t("catalog.photos.addMain")} aspect="aspect-square" />
              {form.gallery.map((u, i) => (
                <ImageUpload compact key={u + i} value={u} onChange={(nu) => set("gallery", nu ? form.gallery.map((x, j) => (j === i ? nu : x)) : form.gallery.filter((_, j) => j !== i))} folder="products" label={t("catalog.photos.add")} aspect="aspect-square" />
              ))}
              {Array.from({ length: Math.min(8 - form.gallery.length, Math.max(1, 3 - form.gallery.length)) }).map((_, i) => (
                <ImageUpload compact key={`new-${form.gallery.length}-${i}`} value={null} onChange={addGallery} folder="products" label={t("catalog.photos.add")} aspect="aspect-square" />
              ))}
            </div>
            <p className="mt-1.5 text-[13px] leading-[18px] text-ink-2">{t("catalog.photos.hint")}</p>
          </section>

          {languages.length > 1 ? (
            <div>
              <LangSegmented languages={languages} defaultLanguage={defaultLang} active={lang} onChange={setLang} filled={filled} />
              <p className="mt-1.5 text-[13px] leading-[18px] text-ink-2">{isDefault ? t("catalog.lang.defaultHint") : t("catalog.lang.otherHint")}</p>
            </div>
          ) : null}

          <Field label={t("catalog.field.title")} required={isDefault} error={isDefault ? errs.title : null}>
            <Input className={ctl} value={view.title} maxLength={120} onChange={(e) => edit("title", e.target.value)} />
          </Field>
          <PrefixField label={t("catalog.field.listPrice")} prefix={currencySymbol(form.currency)} required error={errs.list} value={form.list} onChange={(v) => set("list", v)} />

          <section>
            <div className={plate}>
              {isDefault && categories.length ? (
                <label className={row}>
                  <span className="text-base font-semibold text-ink">{t("catalog.field.category")}</span>
                  <Select className="h-10 w-auto max-w-[60%] border-0 pl-2 pr-7 text-right text-[15px] font-semibold text-ink-2 focus-visible:ring-0" value={form.category} onChange={(e) => set("category", e.target.value)}>
                    {categories.map((c) => <option key={c} value={c}>{t(`catalog.cat.${c}`)}</option>)}
                  </Select>
                </label>
              ) : null}
              <div className={row}>
                <span className="text-base font-semibold text-ink">{t("catalog.stock.inStock")}</span>
                <Switch checked={!form.soldOut} onCheckedChange={(v) => set("soldOut", !v)} label={t("catalog.stock.inStock")} />
              </div>
            </div>
          </section>

          <section className="space-y-3.5">
            <h2 className={groupTitle}>{t("catalog.section.basics")}</h2>
            <Field label={t("catalog.field.short")} hint={t("catalog.field.shortHint")}>
              <Input className={ctl} value={view.short} maxLength={300} onChange={(e) => edit("short", e.target.value)} />
            </Field>
            {isDefault && appCategories.length ? (
              <Field label={t("catalog.field.appCategory")} hint={t("catalog.field.appCategoryHint")}>
                <Select className={ctl} value={form.appCategory} onChange={(e) => set("appCategory", e.target.value)}>
                  <option value="">{t("catalog.appCat.choose")}</option>
                  {appCategories.map((c) => <option key={c.id} value={c.id}>{t(`catalog.appCat.${merchant!.service_line}.${c.id}`)}</option>)}
                </Select>
              </Field>
            ) : null}
            <Field label={t("catalog.field.long")}>
              <Textarea rows={6} value={view.long} maxLength={4000} onChange={(e) => edit("long", e.target.value)} />
            </Field>
          </section>
        </div>

        <div className={cn("space-y-4", !embedded && "lg:sticky lg:top-6")}>
          <section>
            <h2 className={groupTitle}>{t("catalog.section.priceMore")}</h2>
            <div className={cn(plate, "grid gap-4 p-4")}>
              <Field label={t("catalog.field.salePrice")} hint={t("catalog.field.salePriceHint")} error={errs.sale}>
                <Input className={ctl} inputMode="decimal" value={form.sale} onChange={(e) => set("sale", e.target.value)} />
              </Field>
              <Field label={t("catalog.field.currency")}>
                <FlagSelect title={t("catalog.field.currency")} className={ctl} value={form.currency} onChange={(v) => set("currency", v)} options={currencyOpts} />
              </Field>
            </div>
          </section>

          <section>
            <h2 className={groupTitle}>{t("catalog.section.stock")}</h2>
            <div className={plate}>
              <div className={row}>
                <span className="text-base font-semibold text-ink">{t("catalog.field.unlimited")}</span>
                <Switch checked={form.unlimited} onCheckedChange={(v) => set("unlimited", v)} label={t("catalog.field.unlimited")} />
              </div>
              {!form.unlimited ? (
                <div className="border-t border-hairline p-4">
                  <Field label={t("catalog.field.stock")} error={errs.stock}>
                    <Input className={ctl} inputMode="numeric" value={form.stock} onChange={(e) => set("stock", e.target.value)} />
                  </Field>
                </div>
              ) : null}
            </div>
          </section>

          <section>
            <h2 className={groupTitle}>{t("catalog.section.fulfilment")}</h2>
            <div className={cn(plate, "space-y-3 p-4")}>
              <div role="radiogroup" aria-label={t("catalog.section.fulfilment")} className="grid grid-cols-3 gap-0.5 rounded-[14px] bg-plate-quiet p-[3px]">
                {modes.map((m) => (
                  <button key={m.v} type="button" role="radio" aria-checked={form.mode === m.v} onClick={() => set("mode", m.v)} className={cn("flex min-h-[38px] items-center justify-center gap-1.5 rounded-[11px] px-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring", form.mode === m.v ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,22,28,.12)]" : "text-ink-2 hover:text-ink")}>
                    {m.icon}
                    {m.label}
                  </button>
                ))}
              </div>
              {fulMissing ? (
                <Banner tone="warning" title={form.mode === "pickup" ? t("catalog.fulfilment.pickupMissing") : t("catalog.fulfilment.zonesMissing")} action={<Link href="/catalog/fulfillment" className="text-sm font-semibold underline">{t("catalog.fulfilment.setup")}</Link>} />
              ) : (
                <p className="text-[13px] leading-[18px] text-ink-2">{t(`catalog.mode.${form.mode}Hint`)}</p>
              )}
            </div>
          </section>

          <p className="px-1 text-[13px] leading-[18px] text-ink-2">{t("catalog.form.moderationHint")}</p>

          {current && status !== "archived" ? (
            <Button type="button" variant="danger-quiet" onClick={() => setArchiveOpen(true)}>
              <Archive />
              {t("catalog.action.archive")}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Sticky bar: a note, then Save draft and Publish side by side. */}
      <div className={cn("sticky z-30 bg-white py-3", embedded ? "-bottom-4 -mx-5 -mb-4 px-5 shadow-[0_-1px_0_var(--hairline)]" : "bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 px-4 shadow-[0_-1px_0_var(--hairline)] md:bottom-4 md:mx-0 md:rounded-[20px] md:border md:border-hairline md:shadow-none")}>
        {!canPublish ? <p className="mb-2 text-center text-[13px] font-medium leading-[18px] text-ink-2">{t("catalog.form.publishLater")}</p> : dirty ? <p className="mb-2 text-center text-[13px] font-medium leading-[18px] text-ink-2">{t("catalog.form.unsaved")}</p> : null}
        <div className="flex gap-3 md:justify-end">
          <Button type="button" size="lg" variant="secondary" className="flex-1 md:flex-none" busy={busy === "draft"} disabled={busy !== null} onClick={() => void save("draft")}>
            {live ? t("catalog.action.moveToDraft") : t("catalog.action.saveDraft")}
          </Button>
          <Button type="button" size="lg" className="flex-1 md:flex-none" busy={busy === "live"} disabled={busy !== null || !canPublish} onClick={() => void save("live")}>
            {live ? t("catalog.action.saveChanges") : t("catalog.action.publish")}
          </Button>
        </div>
      </div>

      <ConfirmDialog open={archiveOpen} onOpenChange={setArchiveOpen} title={t("catalog.archive.title")} description={t("catalog.archive.body")} confirmLabel={t("catalog.action.archive")} cancelLabel={t("action.cancel")} destructive busy={archiving} onConfirm={archive} />
    </form>
  )
}
