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
import { categoriesFor, isUserAmount, num, PRODUCTS_KEY, type FulfillmentData, type Product } from "./shared"
import { newDraftId, useProductDraft } from "./draft"
import { currencySymbol, LangSegmented, PrefixField } from "./ui"
import { fromDrafts, OptionsEditor, optionsProblem, toDrafts, type GroupDraft } from "./options-editor"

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
  pricing: "fixed" | "user_input"
  min: string
  max: string
  options: GroupDraft[]
  list: string
  sale: string
  currency: string
  unlimited: boolean
  stock: string
  soldOut: boolean
  mode: "delivery" | "pickup" | "digital"
  tr: Record<string, Tr>
}
type Errs = Partial<Record<"title" | "list" | "sale" | "stock" | "amounts" | "options", string>>

const ctl = "h-12"
const priceText = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? "" : String(Number(v)))

function initial(p: Product | null, currency: string, category: string, canPublish: boolean): FormState {
  const tr: Record<string, Tr> = {}
  for (const [l, v] of Object.entries(p?.translations ?? {})) tr[l] = { title: v?.title ?? "", short: v?.short_description ?? "", long: v?.long_description ?? "" }
  return {
    title: p?.title ?? "",
    short: p?.short_description ?? "",
    long: p?.long_description ?? "",
    category: p?.category ?? "",
    appCategory: p?.main_category ?? "",
    image: p?.image_url ?? null,
    gallery: p?.gallery ?? [],
    pricing: p && isUserAmount(p) ? "user_input" : "fixed",
    min: priceText(p?.funded_min),
    max: priceText(p?.funded_max),
    options: toDrafts(p?.options),
    list: priceText(p?.list_price),
    sale: priceText(p?.sale_price),
    currency: (p && isUserAmount(p) ? p.default_input_currency : null) ?? p?.fixed_currency ?? currency,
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
  /** Continue the unfinished new product with this id. */
  draftId?: string | null
  /** Inside the catalog slide-over: one column, and saving hands control back instead of navigating. */
  embedded?: boolean
  onSaved?: (p: Product) => void
  onArchived?: () => void
  onDirtyChange?: (dirty: boolean) => void
}

export function ProductForm({ product, draftId = null, seed = null, embedded, onSaved, onArchived, onDirtyChange }: ProductFormProps) {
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
      const next = { ...f, currency: f.currency || currency }
      setSaved((s) => (s === JSON.stringify(f) ? JSON.stringify(next) : s))
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchant?.id, merchant?.service_line])

  const dirty = JSON.stringify(form) !== saved
  // Autosave (see ./draft). An existing product's draft shares its id; a new one gets its own.
  const [ownId] = React.useState(() => draftId ?? newDraftId())
  const id = product?.id ?? ownId
  const draft = useProductDraft<FormState>({ merchantId: merchant?.id, id, productId: product?.id ?? null, form, saved, setForm })
  React.useEffect(() => { onDirtyChange?.(dirty) }, [dirty, onDirtyChange])
  React.useEffect(() => {
    if (!dirty || draft.state === "saved" || draft.state === "local") return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = "" }
    window.addEventListener("beforeunload", h)
    return () => window.removeEventListener("beforeunload", h)
  }, [dirty, draft.state])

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
    if (form.pricing === "user_input") {
      const min = num(form.min), max = num(form.max)
      if (!(min > 0) || !(max >= min)) e.amounts = t("errors.AMOUNT_LIMITS_REQUIRED")
    } else {
      const list = num(form.list)
      if (!(list > 0)) e.list = t("errors.PRICE_REQUIRED")
      if (form.sale.trim()) {
        const sale = num(form.sale)
        if (!(sale > 0) || (list > 0 && sale >= list)) e.sale = t("errors.SALE_PRICE_TOO_HIGH")
      }
      const problem = optionsProblem(form.options, form.sale.trim() ? num(form.sale) : list)
      if (problem) e.options = t(problem)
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
      ...(form.pricing === "user_input"
        ? { pricing_type: "user_input", funded_min: num(form.min), funded_max: num(form.max) }
        : { pricing_type: "fixed", list_price: num(form.list), sale_price: form.sale.trim() ? num(form.sale) : null }),
      // Sent only when the product has (or had) options, so a database without them is not asked to store any.
      ...(form.pricing === "user_input" ? (current?.options?.length ? { options: [] } : {}) : form.options.length || current?.options?.length ? { options: fromDrafts(form.options) } : {}),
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
      draft.drop()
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
      draft.drop()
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
  const userAmount = form.pricing === "user_input"
  // Mirrors productContentChanged in the API: these edits take an approved listing out of the store until it is approved again.
  const contentOf = (f: FormState) => JSON.stringify([f.title.trim(), f.short.trim(), f.long.trim(), f.image, f.gallery, f.category, f.appCategory, f.pricing, f.mode === "digital", Object.entries(f.tr).filter(([, v]) => v.title.trim() || v.short.trim() || v.long.trim()), f.options.map((g) => [g.id, g.name.trim(), g.required, g.max, g.choices.map((c) => [c.id, c.name.trim()])])])
  const willReview = current?.review_status === "approved" && contentOf(form) !== contentOf(JSON.parse(saved) as FormState)
  const live = status === "live"
  // The design's inset group: one white plate of rows, hairlines between them.
  const plate = "overflow-hidden rounded-[20px] bg-white"
  const row = "flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 [&+&]:border-t [&+&]:border-hairline"
  const groupTitle = "px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2"

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(live && canPublish ? "live" : "draft") }} className="space-y-4" noValidate>
      {serverError ? <Banner tone="destructive" title={serverError} /> : null}
      {draft.restored && dirty ? <Banner tone="neutral" title={t("catalog.draft.restored")} action={<Button type="button" size="sm" variant="secondary" onClick={() => { draft.drop(); setForm(JSON.parse(saved) as FormState) }}>{t("catalog.draft.discard")}</Button>} /> : null}
      {current?.review_status === "rejected" ? <Banner tone="destructive" title={current.review_note ? t("catalog.review.rejected", { note: current.review_note }) : t("catalog.status.rejected")}>{t("catalog.review.resubmit")}</Banner> : current?.review_status === "pending" ? <Banner tone="warning" title={t("catalog.review.pending")} /> : null}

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
          <div>
            <p className="mb-1.5 text-[13px] font-semibold leading-[18px] text-ink">{t("catalog.pricing.label")}</p>
            <div role="radiogroup" aria-label={t("catalog.pricing.label")} className="grid grid-cols-2 gap-0.5 rounded-[14px] bg-plate-quiet p-[3px]">
              {(["fixed", "user_input"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={form.pricing === v} onClick={() => set("pricing", v)} className={cn("min-h-[38px] rounded-[11px] px-2 py-1 text-sm font-semibold leading-[18px] outline-none focus-visible:ring-2 focus-visible:ring-ring", form.pricing === v ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,22,28,.12)]" : "text-ink-2 hover:text-ink")}>
                  {t(v === "fixed" ? "catalog.pricing.fixed" : "catalog.pricing.userInput")}
                </button>
              ))}
            </div>
            {userAmount ? <p className="mt-1.5 text-[13px] leading-[18px] text-ink-2">{t("catalog.pricing.userInputHint")}</p> : null}
          </div>
          {userAmount ? (
            <div>
              <div className="grid grid-cols-2 gap-2.5">
                <PrefixField label={t("catalog.field.minAmount")} prefix={currencySymbol(form.currency)} required value={form.min} onChange={(v) => set("min", v)} />
                <PrefixField label={t("catalog.field.maxAmount")} prefix={currencySymbol(form.currency)} required value={form.max} onChange={(v) => set("max", v)} />
              </div>
              {errs.amounts ? <p role="alert" className="mt-1.5 text-[13px] leading-[18px] text-destructive-text">{errs.amounts}</p> : null}
            </div>
          ) : (
            <PrefixField label={t("catalog.field.listPrice")} prefix={currencySymbol(form.currency)} required error={errs.list} value={form.list} onChange={(v) => set("list", v)} />
          )}

          <section>
            <div className={plate}>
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
            {isDefault && categories.length ? (
              <Field label={t("catalog.field.category")} hint={t("catalog.field.categoryHint")}>
                <FlagSelect title={t("catalog.field.category")} className={ctl} placeholder={t("catalog.appCat.choose")} value={form.category} onChange={(v) => set("category", v)} options={categories.map((c) => ({ value: c, label: t(`catalog.cat.${c}`) }))} />
              </Field>
            ) : null}
            {isDefault && appCategories.length ? (
              <Field label={t("catalog.field.appCategory")} hint={t("catalog.field.appCategoryHint")}>
                <FlagSelect title={t("catalog.field.appCategory")} className={ctl} placeholder={t("catalog.appCat.choose")} value={form.appCategory} onChange={(v) => set("appCategory", v)} options={appCategories.map((c) => ({ value: c.id, label: t(`catalog.appCat.${merchant!.service_line}.${c.id}`) }))} />
              </Field>
            ) : null}
            <Field label={t("catalog.field.long")}>
              <Textarea rows={6} value={view.long} maxLength={4000} onChange={(e) => edit("long", e.target.value)} />
            </Field>
          </section>

          {!userAmount && (!current || current.options !== undefined) ? <OptionsEditor value={form.options} onChange={(v) => set("options", v)} symbol={currencySymbol(form.currency)} error={errs.options} /> : null}
        </div>

        <div className={cn("space-y-4", !embedded && "lg:sticky lg:top-6")}>
          <section>
            <h2 className={groupTitle}>{t(userAmount ? "catalog.field.currency" : "catalog.section.priceMore")}</h2>
            <div className={cn(plate, "grid gap-4 p-4")}>
              {userAmount ? null : (
                <Field label={t("catalog.field.salePrice")} hint={t("catalog.field.salePriceHint")} error={errs.sale}>
                  <Input className={ctl} inputMode="decimal" value={form.sale} onChange={(e) => set("sale", e.target.value)} />
                </Field>
              )}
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
                <Banner tone="warning" title={form.mode === "pickup" ? t("catalog.fulfilment.pickupMissing") : t("catalog.fulfilment.zonesMissing")} action={<Link href="/settings?tab=business&section=fulfilment" className="text-sm font-semibold underline">{t("catalog.fulfilment.setup")}</Link>} />
              ) : (
                <p className="text-[13px] leading-[18px] text-ink-2">{t(`catalog.mode.${form.mode}Hint`)}</p>
              )}
            </div>
          </section>

          {willReview ? <Banner tone="warning" title={t("catalog.review.willReview")} /> : <p className="px-1 text-[13px] leading-[18px] text-ink-2">{t("catalog.form.moderationHint")}</p>}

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
        {!canPublish ? <p className="mb-2 text-center text-[13px] font-medium leading-[18px] text-ink-2">{t("catalog.form.publishLater")}</p> : dirty ? <p aria-live="polite" className="mb-2 text-center text-[13px] font-medium leading-[18px] text-ink-2">{t(draft.state === "saved" ? "catalog.draft.saved" : draft.state === "local" ? "catalog.draft.local" : "catalog.draft.saving")}</p> : null}
        <div className="flex flex-wrap gap-3 md:justify-end">
          <Button type="button" size="lg" variant="secondary" className="grow md:grow-0" busy={busy === "draft"} disabled={busy !== null} onClick={() => void save("draft")}>
            {live ? t("catalog.action.moveToDraft") : t("catalog.action.saveDraft")}
          </Button>
          <Button type="button" size="lg" className="grow md:grow-0" busy={busy === "live"} disabled={busy !== null || !canPublish} onClick={() => void save("live")}>
            {live ? t("catalog.action.saveChanges") : t("catalog.action.publish")}
          </Button>
        </div>
      </div>

      <ConfirmDialog open={archiveOpen} onOpenChange={setArchiveOpen} title={t("catalog.archive.title")} description={t("catalog.archive.body")} confirmLabel={t("catalog.action.archive")} cancelLabel={t("action.cancel")} destructive busy={archiving} onConfirm={archive} />
    </form>
  )
}
