"use client"

import { t, tn } from "@/lib/i18n"
import { useEffect, useMemo, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, Loader2, ImagePlus, Package, Search, X, ExternalLink } from "lucide-react"
import { officeFetch } from "@/lib/api-client"
import { categoryMatchesSlug, hubProductBelongsToServiceLine } from "@/lib/hub-slug"
import { type HubMarketplaceLineSlug } from "@/lib/hub-office-paths"
import { useOfficeData } from "@/hooks/use-office-data"
import { uploadHubProductImage } from "@/lib/upload-hub-assets"
import { OFFICE_UI_CACHE_TTL_MS } from "@/lib/office-ui-cache"
import { OFFICE_HUB_PRODUCTS_CACHE_KEY, OFFICE_HUB_VENDORS_CACHE_KEY } from "@/lib/hub-office-client-cache"
import { HUB_PRODUCT_MAIN_CATEGORIES } from "@ciuna/shared"

const MAIN_LABEL = {
  food: new Map<string, string>(HUB_PRODUCT_MAIN_CATEGORIES.food.map((c) => [c.id, c.label])),
  mart: new Map<string, string>(HUB_PRODUCT_MAIN_CATEGORIES.mart.map((c) => [c.id, c.label])),
}

type HubProduct = {
  id: string
  title: string
  image_url?: string | null
  category: string
  /** Meal type (Food) or aisle (Mart) the apps browse by; undefined before product-main-category.sql. */
  main_category?: string | null
  vendor_id?: string | null
  status: string
  pricing_type: string
  fulfillment_type?: "online" | "in_person" | "vendor"
  fixed_amount: number | null
  list_price?: number | null
  sale_price?: number | null
  service_line_slug?: string | null
  fixed_currency: string | null
  fee_percent: number | null
  is_featured?: boolean
  updated_at: string
  stock_quantity?: number | null
  sold_out?: boolean | null
  funded_min?: number | null
  funded_max?: number | null
  default_input_currency?: string | null
  sla_text?: string | null
  short_description?: string | null
}

const HUB_PRODUCTS_CACHE_VERSION = 3
const HUB_VENDORS_CACHE_VERSION = 1

type HubVendorsDisk = {
  vendors: { id: string; name: string; service_line_slug: string }[]
  timestamp: number
  v: number
}

function readHubProductsCacheEntry(): { products: HubProduct[]; fresh: boolean } {
  if (typeof window === "undefined") return { products: [], fresh: false }
  try {
    const raw = localStorage.getItem(OFFICE_HUB_PRODUCTS_CACHE_KEY)
    if (!raw) return { products: [], fresh: false }
    const parsed = JSON.parse(raw) as { products?: HubProduct[]; timestamp?: number; v?: number }
    if (parsed.v !== HUB_PRODUCTS_CACHE_VERSION) {
      try {
        localStorage.removeItem(OFFICE_HUB_PRODUCTS_CACHE_KEY)
      } catch {
        /* ignore */
      }
      return { products: [], fresh: false }
    }
    const products = Array.isArray(parsed.products) ? parsed.products : []
    const ts = typeof parsed.timestamp === "number" ? parsed.timestamp : 0
    const fresh = products.length > 0 && ts > 0 && Date.now() - ts < OFFICE_UI_CACHE_TTL_MS
    return { products, fresh }
  } catch {
    return { products: [], fresh: false }
  }
}

function writeHubProductsCache(products: HubProduct[]) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(
      OFFICE_HUB_PRODUCTS_CACHE_KEY,
      JSON.stringify({ products, timestamp: Date.now(), v: HUB_PRODUCTS_CACHE_VERSION }),
    )
  } catch {
    // ignore cache write failures
  }
}

function readHubVendorsCacheEntry(): {
  vendors: { id: string; name: string; service_line_slug: string }[]
  fresh: boolean
} {
  if (typeof window === "undefined") return { vendors: [], fresh: false }
  try {
    const raw = localStorage.getItem(OFFICE_HUB_VENDORS_CACHE_KEY)
    if (!raw) return { vendors: [], fresh: false }
    const parsed = JSON.parse(raw) as HubVendorsDisk
    if (parsed.v !== HUB_VENDORS_CACHE_VERSION) {
      try {
        localStorage.removeItem(OFFICE_HUB_VENDORS_CACHE_KEY)
      } catch {
        /* ignore */
      }
      return { vendors: [], fresh: false }
    }
    const vendors = Array.isArray(parsed.vendors) ? parsed.vendors : []
    const ts = typeof parsed.timestamp === "number" ? parsed.timestamp : 0
    const fresh = vendors.length > 0 && ts > 0 && Date.now() - ts < OFFICE_UI_CACHE_TTL_MS
    return { vendors, fresh }
  } catch {
    return { vendors: [], fresh: false }
  }
}

function writeHubVendorsCache(vendors: { id: string; name: string; service_line_slug: string }[]) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(
      OFFICE_HUB_VENDORS_CACHE_KEY,
      JSON.stringify({ vendors, timestamp: Date.now(), v: HUB_VENDORS_CACHE_VERSION }),
    )
  } catch {
    /* ignore */
  }
}

function parseSlaTextToTimer(sla: string | null | undefined): {
  hours: number
  minutes: number
  seconds: number
} {
  const raw = String(sla || "").trim()
  if (!raw) return { hours: 1, minutes: 0, seconds: 0 }

  const hhmmss = raw.match(/(\d{1,2}):(\d{1,2}):(\d{1,2})/)
  if (hhmmss) {
    return {
      hours: Math.max(0, Number.parseInt(hhmmss[1], 10) || 0),
      minutes: Math.max(0, Math.min(59, Number.parseInt(hhmmss[2], 10) || 0)),
      seconds: Math.max(0, Math.min(59, Number.parseInt(hhmmss[3], 10) || 0)),
    }
  }

  const h = raw.match(/(\d+)\s*h/i)
  const m = raw.match(/(\d+)\s*m/i)
  const s = raw.match(/(\d+)\s*s/i)
  if (h || m || s) {
    return {
      hours: Math.max(0, Number.parseInt(h?.[1] || "0", 10) || 0),
      minutes: Math.max(0, Math.min(59, Number.parseInt(m?.[1] || "0", 10) || 0)),
      seconds: Math.max(0, Math.min(59, Number.parseInt(s?.[1] || "0", 10) || 0)),
    }
  }

  return { hours: 1, minutes: 0, seconds: 0 }
}

export function OfficeHubProductsView({
  fixedLineSlug,
  initialCreate = false,
  initialEditId,
}: {
  fixedLineSlug: HubMarketplaceLineSlug
  initialCreate?: boolean
  initialEditId?: string
}) {
  const serviceLineSlug = fixedLineSlug
  const { data: officeData } = useOfficeData()
  const initialProducts = typeof window !== "undefined" ? readHubProductsCacheEntry().products : []
  const initialVendorsEntry =
    typeof window !== "undefined" ? readHubVendorsCacheEntry() : { vendors: [], fresh: false }
  const [products, setProducts] = useState<HubProduct[]>(initialProducts)
  const [loading, setLoading] = useState(() => initialProducts.length === 0)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(initialCreate)
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [uploadingImage, setUploadingImage] = useState(false)
  const [slaTimer, setSlaTimer] = useState({ hours: 1, minutes: 0, seconds: 0 })
  const [hubVendors, setHubVendors] = useState<{ id: string; name: string; service_line_slug: string }[]>(
    () => initialVendorsEntry.vendors,
  )
  const [vendorMenuOpen, setVendorMenuOpen] = useState(false)
  const [vendorSearch, setVendorSearch] = useState("")
  const [form, setForm] = useState({
    title: "",
    short_description: "",
    long_description: "",
    form_schema_text: "[]",
    fulfillment_mode: "digital",
    require_phone: false,
    category: "Other",
    main_category: "",
    vendor_id: "",
    status: "draft",
    pricing_type: "fixed",
    fulfillment_type: "online",
    list_price: "",
    sale_price: "",
    fixed_currency: "USD",
    default_input_currency: "USD",
    fee_percent: "5",
    funded_min: "",
    funded_max: "",
    sla_text: "",
    image_url: "",
    is_featured: false,
    stock_quantity: "",
    sold_out: false,
  })

  const DEFAULT_CATEGORIES =
    fixedLineSlug === "food"
      ? ["Meals", "Snacks", "Drinks", "Other"]
      : ["Groceries", "Household", "Electronics", "Other"]
  const CATEGORIES = DEFAULT_CATEGORIES

  const displayedProducts = useMemo(() => {
    return products.filter((p) => hubProductBelongsToServiceLine(p, fixedLineSlug))
  }, [products, fixedLineSlug])

  const lineTitle = t(fixedLineSlug === "food" ? "Food" : "Mart")
  const lineVendors = useMemo(
    () => hubVendors.filter((v) => v.service_line_slug === fixedLineSlug),
    [hubVendors, fixedLineSlug],
  )

  const filteredLineVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase()
    if (!q) return lineVendors
    return lineVendors.filter((v) => v.name.toLowerCase().includes(q))
  }, [lineVendors, vendorSearch])

  const filteredCategories = useMemo(() => {
    const q = form.category.trim().toLowerCase()
    if (!q) return CATEGORIES
    // When a known category is selected, show full list on focus/click.
    if (CATEGORIES.some((c) => c.toLowerCase() === q)) return CATEGORIES
    return CATEGORIES.filter((c) => c.toLowerCase().includes(q))
  }, [form.category])

  useEffect(() => {
    let cancelled = false
    const vendorsEntry = readHubVendorsCacheEntry()
    if (vendorsEntry.fresh) return
    void officeFetch("/api/admin/hub/vendors")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("vendors"))))
      .then((j: { vendors?: { id: string; name: string; service_line_slug: string }[] }) => {
        const list = j.vendors || []
        if (!cancelled) {
          setHubVendors(list)
          writeHubVendorsCache(list)
        }
      })
      .catch(() => {
        if (!cancelled) setHubVendors([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const resetForm = () => {
    setForm({
      title: "",
      short_description: "",
      long_description: "",
      form_schema_text: "[]",
      fulfillment_mode: "digital",
      require_phone: false,
      category: "Other",
    main_category: "",
      vendor_id: "",
      status: "draft",
      pricing_type: "fixed",
      fulfillment_type: "online",
      list_price: "",
      sale_price: "",
      fixed_currency: "USD",
      default_input_currency: "USD",
      fee_percent: "5",
      funded_min: "",
      funded_max: "",
      sla_text: "",
      image_url: "",
      is_featured: false,
      stock_quantity: "",
      sold_out: false,
    })
    setSlaTimer({ hours: 1, minutes: 0, seconds: 0 })
    setVendorSearch("")
    setVendorMenuOpen(false)
  }

  const loadProducts = async () => {
    const res = await officeFetch("/api/admin/hub/products")
    if (!res.ok) throw new Error(t("Failed to load"))
    const data = await res.json()
    const nextProducts = data.products || []
    setProducts(nextProducts)
    writeHubProductsCache(nextProducts)
  }

  useEffect(() => {
    let cancelled = false
    const entry = readHubProductsCacheEntry()
    if (entry.fresh) {
      setLoading(false)
      return
    }
    ;(async () => {
      if (entry.products.length === 0) setLoading(true)
      try {
        await loadProducts()
      } catch (e) {
        if (!cancelled) setError(t("Could not load Hub products"))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const retryLoad = () => {
    setError(null)
    setLoading(true)
    loadProducts()
      .catch(() => setError(t("Could not load Hub products")))
      .finally(() => setLoading(false))
  }

  const openCreate = () => {
    setFormError("")
    setEditingId(null)
    resetForm()
    setDialogOpen(true)
  }

  const openEdit = async (id: string) => {
    try {
      const res = await officeFetch(`/api/admin/hub/products/${id}`)
      if (!res.ok) throw new Error(t("Failed to load product"))
      const { product } = await res.json()
      setFormError("")
      setEditingId(id)
      setForm({
        title: product.title || "",
        short_description: product.short_description || "",
        long_description: product.long_description || "",
        form_schema_text: JSON.stringify(product.form_schema || [], null, 2),
        fulfillment_mode: product.fulfillment_mode || "",
        require_phone: product.require_phone ?? product.fulfillment_mode !== "digital",
        category: product.category || "Other",
        main_category: product.main_category || "",
        vendor_id: product.vendor_id ? String(product.vendor_id) : "",
        status: product.status || "draft",
        pricing_type: product.pricing_type || "fixed",
        fulfillment_type:
          product.fulfillment_type === "in_person"
            ? "in_person"
            : product.fulfillment_type === "vendor"
              ? "vendor"
              : "online",
        list_price:
          product.list_price != null
            ? String(product.list_price)
            : product.fixed_amount != null
              ? String(product.fixed_amount)
              : "",
        sale_price: product.sale_price != null ? String(product.sale_price) : "",
        fixed_currency: product.fixed_currency || "USD",
        default_input_currency: product.default_input_currency || "USD",
        fee_percent: product.fee_percent != null ? String(product.fee_percent) : "0",
        funded_min: product.funded_min != null ? String(product.funded_min) : "",
        funded_max: product.funded_max != null ? String(product.funded_max) : "",
        sla_text: product.sla_text || "",
        image_url: product.image_url || "",
        is_featured: Boolean(product.is_featured),
        stock_quantity: product.stock_quantity != null ? String(product.stock_quantity) : "",
        sold_out: Boolean(product.sold_out),
      })
      const vendorLabel =
        hubVendors
          .filter((v) => v.service_line_slug === fixedLineSlug)
          .find((v) => v.id === (product.vendor_id ? String(product.vendor_id) : ""))?.name || ""
      setVendorSearch(vendorLabel)
      setSlaTimer(parseSlaTextToTimer(product.sla_text))
      setDialogOpen(true)
    } catch (e) {
      alert(e instanceof Error ? e.message : t("Could not load product"))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.fulfillment_type === "vendor" && !String(form.vendor_id || "").trim()) {
      setFormError(t("Choose a vendor for Vendor fulfillment."))
      return
    }
    if (form.pricing_type === "fixed") {
      const list = Number(form.list_price)
      if (!Number.isFinite(list) || list <= 0) {
        setFormError(t("List price is required and must be greater than zero."))
        return
      }
      const saleRaw = String(form.sale_price || "").trim()
      if (saleRaw) {
        const sale = Number(saleRaw)
        if (!Number.isFinite(sale) || sale <= 0) {
          setFormError(t("Sale price must be greater than zero when provided."))
          return
        }
      }
    }
    setFormError("")
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        title: form.title,
        short_description: form.short_description || null,
        category: form.category,
        ...(form.main_category ? { main_category: form.main_category } : {}),
        service_line_slug: fixedLineSlug,
        long_description: form.long_description || null,
        form_schema: JSON.parse(form.form_schema_text),
        fulfillment_mode: form.fulfillment_mode,
        require_phone: form.require_phone,
        status: form.status,
        pricing_type: form.pricing_type,
        fulfillment_type: form.fulfillment_type,
        list_price: form.pricing_type === "fixed" ? Number(form.list_price) || null : null,
        sale_price:
          form.pricing_type === "fixed" && String(form.sale_price || "").trim()
            ? Number(form.sale_price) || null
            : null,
        fixed_currency: form.pricing_type === "fixed" ? form.fixed_currency : null,
        default_input_currency: form.default_input_currency,
        fee_percent: Number(form.fee_percent) || 0,
        funded_min: form.funded_min ? Number(form.funded_min) : null,
        funded_max: form.funded_max ? Number(form.funded_max) : null,
        sla_text: `${slaTimer.hours}:${String(slaTimer.minutes).padStart(2, "0")}:${String(slaTimer.seconds).padStart(2, "0")}`,
        image_url: form.image_url || null,
        is_featured: form.is_featured,
        stock_quantity: String(form.stock_quantity || "").trim() ? Number(form.stock_quantity) : null,
        sold_out: Boolean(form.sold_out),
      }
      body.vendor_id = form.vendor_id || null

      const path = editingId ? `/api/admin/hub/products/${editingId}` : "/api/admin/hub/products"
      const method = editingId ? "PATCH" : "POST"
      const res = await officeFetch(path, { method, body: JSON.stringify(body) })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || (editingId ? t("Update failed") : t("Create failed")))
      }
      await loadProducts()
      setDialogOpen(false)
      setEditingId(null)
      resetForm()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : t("Save failed"))
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    if (initialEditId) void openEdit(initialEditId)
  }, [initialEditId])

  const currencyOptions = (
    officeData?.currencies?.length
      ? officeData.currencies.filter((c: { code?: string; status?: string }) => c?.code && c.status !== "inactive")
      : [{ code: "USD", name: "US Dollar", flag_svg: "" }]
  ) as { code: string; name?: string; flag_svg?: string }[]
  const renderCurrencyItems = () =>
    currencyOptions.map((c) => (
      <SelectItem key={c.code} value={c.code}>
        <span className="inline-flex items-center gap-2">
          {c.flag_svg ? <span className="h-4 w-4 shrink-0" dangerouslySetInnerHTML={{ __html: c.flag_svg }} /> : null}
          <span>{c.code}</span>
          {c.name ? <span className="text-muted-foreground">— {c.name}</span> : null}
        </span>
      </SelectItem>
    ))

  const filtersActive = search.trim() !== "" || statusFilter !== "all"
  const shownProducts = displayedProducts.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return `${p.title} ${p.category} ${p.main_category ?? ""}`.toLowerCase().includes(q)
  })

  const priceCell = (p: HubProduct) => {
    if (p.pricing_type !== "fixed") return t("Fee {percent}%", { percent: p.fee_percent ?? 0 })
    const list = p.list_price != null ? Number(p.list_price) : p.fixed_amount != null ? Number(p.fixed_amount) : null
    const sale = p.sale_price != null ? Number(p.sale_price) : null
    const cur = p.fixed_currency ?? ""
    if (list == null || !Number.isFinite(list)) return "—"
    if (sale != null && Number.isFinite(sale) && sale > 0 && sale !== list) {
      return (
        <span>
          <span className="font-medium">{sale}</span> {cur}
          <span className="block text-xs text-muted-foreground">
            {t("list {amount}", { amount: `${list} ${cur}` })}
          </span>
        </span>
      )
    }
    return `${list} ${cur}`.trim()
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("{line} products", { line: lineTitle })}
          description={t("What customers can order from {line}. Draft products stay hidden in the app.", { line: lineTitle })}
          actions={
            <Button className="h-10" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("New product")}
            </Button>
          }
        />

        <Sheet
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          size="lg"
          title={editingId ? t("Edit {line} product", { line: lineTitle }) : t("New {line} product", { line: lineTitle })}
          description={t("Fill in the basics first. You can change anything later.")}
          bodyClassName="[&_input[type=number]]:[-moz-appearance:textfield] [&_input[type=number]::-webkit-inner-spin-button]:appearance-none [&_input[type=number]::-webkit-outer-spin-button]:appearance-none"
          footer={
            <>
              <Button type="button" variant="outline" className="h-10" onClick={() => setDialogOpen(false)} disabled={saving}>
                {t("Cancel")}
              </Button>
              <Button type="submit" form="product-form" className="h-10" disabled={saving || uploadingImage}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                {editingId ? t("Save changes") : t("Create product")}
              </Button>
            </>
          }
        >
            <form id="product-form" onSubmit={handleSubmit} className="space-y-8">
                {formError ? (
                  <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
                    {formError}
                  </p>
                ) : null}

                <FormSection title={t("Basics")} help={t("The name and short line customers see first.")}>
                  <Field label={t("Title")} htmlFor="title">
                    <Input id="title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                  </Field>
                  <Field label={t("Short description")} htmlFor="short">
                    <Input id="short" value={form.short_description} onChange={(e) => setForm({ ...form, short_description: e.target.value })} />
                  </Field>
                  <Field label={t("Full description")} htmlFor="long-desc">
                    <Textarea id="long-desc" rows={4} value={form.long_description} onChange={(e) => setForm({ ...form, long_description: e.target.value })} />
                  </Field>
                </FormSection>

                <FormSection title={t("Image")} help={t("One photo, shown 4:3 in the app.")}>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="image">{t("Product image")}</Label>
                      <label
                        htmlFor="image"
                        className="flex h-[200px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-paper px-4 py-5 text-center transition-colors hover:bg-neutral-surface focus-within:ring-2 focus-within:ring-ring"
                      >
                        <ImagePlus className="h-5 w-5 text-muted-foreground" aria-hidden />
                        <span className="text-sm font-medium text-foreground">
                          {uploadingImage ? t("Uploading…") : t("Click to upload product image")}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {t("PNG, JPG, WEBP, max 5MB. Recommended 4:3 ratio (1200 x 900px), not square.")}
                        </span>
                      </label>
                      <Input
                        id="image"
                        type="file"
                        className="sr-only"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          try {
                            setUploadingImage(true)
                            const url = await uploadHubProductImage(file)
                            setForm((prev) => ({ ...prev, image_url: url }))
                          } catch (err) {
                            setFormError(err instanceof Error ? err.message : t("Image upload failed"))
                          } finally {
                            setUploadingImage(false)
                          }
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>{t("Preview")}</Label>
                      <div className="h-[200px] w-full overflow-hidden rounded-lg border bg-neutral-surface">
                        {form.image_url ? (
                          <img src={form.image_url} alt={t("Product preview")} className="h-full w-full object-contain" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center p-2">
                            <div className="flex aspect-[4/3] max-h-full w-full items-center justify-center rounded-md border border-dashed border-border bg-paper text-xs text-muted-foreground">
                              {t("4:3 preview area")}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </FormSection>

                <FormSection title={t("Where it shows")} help={t("How customers find the product and who sells it.")}>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field
                      label={t("Shows in the app under")}
                      htmlFor="main-category"
                      hint={t("Where customers find it when they browse {line}.", { line: lineTitle })}
                    >
                      <Select value={form.main_category || ""} onValueChange={(v) => setForm({ ...form, main_category: v })}>
                        <SelectTrigger id="main-category">
                          <SelectValue placeholder={fixedLineSlug === "food" ? t("Choose a meal type") : t("Choose an aisle")} />
                        </SelectTrigger>
                        <SelectContent>
                          {HUB_PRODUCT_MAIN_CATEGORIES[fixedLineSlug].map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {t(c.label)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t("Category")} htmlFor="category" hint={t("The store's own menu section. Pick one or type your own.")}>
                      <div className="relative">
                        <Input
                          id="category"
                          value={form.category}
                          autoComplete="off"
                          onFocus={() => setCategoryMenuOpen(true)}
                          onBlur={() => setTimeout(() => setCategoryMenuOpen(false), 120)}
                          onChange={(e) => {
                            setForm({ ...form, category: e.target.value })
                            setCategoryMenuOpen(true)
                          }}
                          placeholder={t("Select or type category")}
                        />
                        {categoryMenuOpen ? (
                          <div className="absolute z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
                            {filteredCategories.length > 0 ? (
                              filteredCategories.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  className="min-h-10 w-full px-3 py-2 text-left text-sm hover:bg-neutral-surface"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => {
                                    setForm({ ...form, category: c })
                                    setCategoryMenuOpen(false)
                                  }}
                                >
                                  {c}
                                </button>
                              ))
                            ) : (
                              <div className="px-3 py-2 text-sm text-muted-foreground">{t("No suggestion. Save to use your own value.")}</div>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </Field>
                    <Field label={t("Status")} htmlFor="status">
                      <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                        <SelectTrigger id="status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="draft">{t("Draft##product")}</SelectItem>
                          <SelectItem value="live">{t("Live##product")}</SelectItem>
                          <SelectItem value="archived">{t("Archived##product")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field
                      label={form.fulfillment_type === "vendor" ? t("Vendor") : t("Storefront vendor (optional)")}
                      htmlFor="vendor-search"
                    >
                      <div className="relative">
                        <Input
                          id="vendor-search"
                          value={vendorSearch}
                          autoComplete="off"
                          onFocus={() => setVendorMenuOpen(true)}
                          onBlur={() => setTimeout(() => setVendorMenuOpen(false), 150)}
                          onChange={(e) => {
                            setVendorSearch(e.target.value)
                            setVendorMenuOpen(true)
                            setForm({ ...form, vendor_id: "" })
                          }}
                          placeholder={t("Search vendors…")}
                        />
                        {vendorMenuOpen ? (
                          <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
                            {filteredLineVendors.length > 0 ? (
                              filteredLineVendors.map((v) => (
                                <button
                                  key={v.id}
                                  type="button"
                                  className="min-h-10 w-full px-3 py-2 text-left text-sm hover:bg-neutral-surface"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => {
                                    setForm({ ...form, vendor_id: v.id })
                                    setVendorSearch(v.name)
                                    setVendorMenuOpen(false)
                                  }}
                                >
                                  {v.name}
                                </button>
                              ))
                            ) : (
                              <div className="px-3 py-2 text-sm text-muted-foreground">{t("No matching vendors.")}</div>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </Field>
                  </div>
                  <div className="flex items-center gap-2 rounded-md border border-border bg-paper px-3 py-2.5">
                    <Checkbox id="hub-featured" checked={form.is_featured} onCheckedChange={(v) => setForm({ ...form, is_featured: v === true })} />
                    <Label htmlFor="hub-featured" className="cursor-pointer text-sm font-normal">
                      {t("Featured (shows first in the {line} catalog in the app)", { line: lineTitle })}
                    </Label>
                  </div>
                </FormSection>

                <FormSection title={t("Pricing")} help={t("Fixed price, or let the customer enter an amount.")}>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label={t("Pricing type")} htmlFor="pricing-type">
                      <Select value={form.pricing_type} onValueChange={(v) => setForm({ ...form, pricing_type: v })}>
                        <SelectTrigger id="pricing-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fixed">{t("Fixed amount")}</SelectItem>
                          <SelectItem value="user_input">{t("User input amount")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t("Fee %")} htmlFor="fee-percent">
                      <Input id="fee-percent" type="number" step="0.01" min={0} value={form.fee_percent} onChange={(e) => setForm({ ...form, fee_percent: e.target.value })} />
                    </Field>
                  </div>
                  {form.pricing_type === "fixed" ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <Field label={t("List price")} htmlFor="list-price">
                        <Input id="list-price" type="number" step="0.01" min={0.01} value={form.list_price} onChange={(e) => setForm({ ...form, list_price: e.target.value })} required />
                      </Field>
                      <Field label={t("Sale price (optional)")} htmlFor="sale-price">
                        <Input id="sale-price" type="number" step="0.01" min={0.01} value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value })} placeholder={t("Same as list if empty")} />
                      </Field>
                      <Field label={t("Currency")} htmlFor="fixed-currency">
                        <Select value={form.fixed_currency} onValueChange={(v) => setForm({ ...form, fixed_currency: v })}>
                          <SelectTrigger id="fixed-currency">
                            <SelectValue placeholder={t("Select currency")} />
                          </SelectTrigger>
                          <SelectContent className="max-h-[220px] overflow-y-auto">{renderCurrencyItems()}</SelectContent>
                        </Select>
                      </Field>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <Field label={t("Default input currency")} htmlFor="input-currency">
                        <Select value={form.default_input_currency} onValueChange={(v) => setForm({ ...form, default_input_currency: v })}>
                          <SelectTrigger id="input-currency">
                            <SelectValue placeholder={t("Select currency")} />
                          </SelectTrigger>
                          <SelectContent className="max-h-[220px] overflow-y-auto">{renderCurrencyItems()}</SelectContent>
                        </Select>
                      </Field>
                      <Field label={t("Funded min (optional)")} htmlFor="funded-min">
                        <Input id="funded-min" type="number" step="0.01" value={form.funded_min} onChange={(e) => setForm({ ...form, funded_min: e.target.value })} />
                      </Field>
                      <Field label={t("Funded max (optional)")} htmlFor="funded-max">
                        <Input id="funded-max" type="number" step="0.01" value={form.funded_max} onChange={(e) => setForm({ ...form, funded_max: e.target.value })} />
                      </Field>
                    </div>
                  )}
                </FormSection>

                <FormSection title={t("Fulfilment and stock")} help={t("How the order is delivered and how many are left.")}>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label={t("Fulfillment##method")} htmlFor="fulfillment-mode">
                      <Select
                        value={form.fulfillment_mode}
                        onValueChange={(v: "digital" | "delivery" | "pickup") =>
                          setForm({
                            ...form,
                            fulfillment_mode: v,
                            fulfillment_type: v === "digital" ? "online" : v === "delivery" ? "in_person" : "vendor",
                            require_phone: v !== "digital",
                          })
                        }
                      >
                        <SelectTrigger id="fulfillment-mode">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="digital">{t("Digital: Office delivers privately")}</SelectItem>
                          <SelectItem value="delivery">{t("Delivery: eligible address required")}</SelectItem>
                          <SelectItem value="pickup">{t("Pickup: vendor location")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t("Stock quantity (optional)")} htmlFor="stock">
                      <Input id="stock" type="number" min={0} step={1} value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} placeholder={t("Unlimited if empty")} />
                    </Field>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox id="require-phone" checked={form.require_phone} onCheckedChange={(v) => setForm({ ...form, require_phone: v === true })} />
                      <Label htmlFor="require-phone" className="cursor-pointer text-sm font-normal">{t("Require phone at checkout")}</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox id="sold-out" checked={form.sold_out} onCheckedChange={(v) => setForm({ ...form, sold_out: v === true })} />
                      <Label htmlFor="sold-out" className="cursor-pointer text-sm font-normal">{t("Mark sold out")}</Label>
                    </div>
                  </div>
                  <fieldset>
                    <legend className="text-sm font-medium leading-none">{t("Delivery time")}</legend>
                    <div className="mt-2 grid max-w-sm grid-cols-3 gap-2">
                      <Field label={t("Hours")} htmlFor="sla-h" small>
                        <Input id="sla-h" type="number" min={0} value={slaTimer.hours} onChange={(e) => setSlaTimer((prev) => ({ ...prev, hours: Math.max(0, Number.parseInt(e.target.value, 10) || 0) }))} />
                      </Field>
                      <Field label={t("Minutes")} htmlFor="sla-m" small>
                        <Input id="sla-m" type="number" min={0} max={59} value={slaTimer.minutes} onChange={(e) => setSlaTimer((prev) => ({ ...prev, minutes: Math.max(0, Math.min(59, Number.parseInt(e.target.value, 10) || 0)) }))} />
                      </Field>
                      <Field label={t("Seconds")} htmlFor="sla-s" small>
                        <Input id="sla-s" type="number" min={0} max={59} value={slaTimer.seconds} onChange={(e) => setSlaTimer((prev) => ({ ...prev, seconds: Math.max(0, Math.min(59, Number.parseInt(e.target.value, 10) || 0)) }))} />
                      </Field>
                    </div>
                  </fieldset>
                </FormSection>

                <FormSection title={t("Checkout fields")} help={t("Extra questions asked at checkout, as JSON: key, label, type, required, options.")}>
                  <Field label={t("Checkout fields (JSON)")} htmlFor="form-schema">
                    <Textarea id="form-schema" rows={5} className="font-mono text-xs" value={form.form_schema_text} onChange={(e) => setForm({ ...form, form_schema_text: e.target.value })} />
                  </Field>
                </FormSection>
            </form>
        </Sheet>

        {loading && products.length === 0 ? (
          <Card>
            <CardContent className="space-y-3 py-2" aria-busy="true" aria-label={t("Loading products")}>
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </CardContent>
          </Card>
        ) : error ? (
          <Card>
            <CardContent>
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm text-destructive-text">
                <span>{error}</span>
                <Button variant="outline" className="h-10" onClick={retryLoad}>
                  {t("Retry")}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : displayedProducts.length === 0 ? (
          <Card>
            <EmptyState
              icon={Package}
              title={t("No {line} products yet", { line: lineTitle })}
              hint={t("Create the first one. It stays hidden until you set it to Live.")}
              action={
                <Button className="h-10" onClick={openCreate}>
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("New product")}
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[14rem] flex-1 space-y-1 sm:max-w-sm">
                <Label htmlFor="product-search" className="text-xs text-muted-foreground">{t("Search")}</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input id="product-search" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Title or category")} />
                </div>
              </div>
              <div className="w-40 space-y-1">
                <Label htmlFor="product-status" className="text-xs text-muted-foreground">{t("Status")}</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger id="product-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("All statuses")}</SelectItem>
                    <SelectItem value="live">{t("Live##product")}</SelectItem>
                    <SelectItem value="draft">{t("Draft##product")}</SelectItem>
                    <SelectItem value="archived">{t("Archived##product")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {filtersActive ? (
                <Button variant="ghost" className="h-10" onClick={() => { setSearch(""); setStatusFilter("all") }}>
                  <X className="h-4 w-4" aria-hidden />
                  {t("Clear")}
                </Button>
              ) : null}
            </div>
            <Card className="gap-0 overflow-hidden py-0">
              {shownProducts.length === 0 ? (
                <EmptyState icon={Search} title={t("No products match")} hint={t("Try a different search or status.")} />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16 pl-4">{t("Image")}</TableHead>
                      <TableHead>{t("Title")}</TableHead>
                      <TableHead>{t("Category")}</TableHead>
                      <TableHead>{t("Type")}</TableHead>
                      <TableHead>{t("Status")}</TableHead>
                      <TableHead>{t("Fulfillment##method")}</TableHead>
                      <TableHead>{t("Featured")}</TableHead>
                      <TableHead className="text-right">{t("Price / fee")}</TableHead>
                      <TableHead className="pr-4 text-right">{t("Actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shownProducts.map((p) => (
                      <RecordRow key={p.id} onOpen={() => void openEdit(p.id)}>
                        <TableCell className="pl-4">
                          <div className="h-10 w-10 overflow-hidden rounded bg-neutral-surface">
                            {p.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" /> : null}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[16rem] min-w-0 break-words font-medium" title={p.title}>{p.title}</TableCell>
                        <TableCell>
                          {p.main_category ? t(MAIN_LABEL[fixedLineSlug].get(p.main_category) ?? p.main_category) : <span className="text-muted-foreground">{t("Not set")}</span>}
                          <div className="text-xs text-muted-foreground">{p.category}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{p.pricing_type === "user_input" ? t("User input") : t("Fixed##product")}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              p.status === "live"
                                ? "bg-success-surface text-success-text"
                                : p.status === "archived"
                                  ? "bg-neutral-surface text-neutral-text"
                                  : "bg-warning-surface text-warning-text"
                            }
                          >
                            {p.status === "live" ? t("Live##product") : p.status === "archived" ? t("Archived##product") : p.status === "draft" ? t("Draft##product") : p.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {!p.fulfillment_type ? (
                            <Badge className="bg-destructive-surface text-destructive-text">{t("Needs review")}</Badge>
                          ) : (
                            <span className="text-sm capitalize">{t(`${String(p.fulfillment_type).replace(/_/g, " ")}##hub`)}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {p.is_featured ? (
                            <Badge className="bg-warning-surface text-warning-text">{t("Featured")}</Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground">{t("No")}</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right text-sm tabular-nums">{priceCell(p)}</TableCell>
                        <TableCell className="pr-4">
                          <div className="flex items-center justify-end gap-2">
                            <Button asChild variant="ghost" size="sm" className="h-10">
                              <a
                                href={`${process.env.NEXT_PUBLIC_APP_URL || "https://app.ciuna.com"}/hub/checkout/${p.id}`}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={t("Preview {title} in the app (opens in a new tab)", { title: p.title })}
                              >
                                {t("Preview##open")}
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                              </a>
                            </Button>
                          </div>
                        </TableCell>
                      </RecordRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {shownProducts.length > 0 ? (
                <p className="border-t px-4 py-3 text-sm text-muted-foreground">
                  {tn(displayedProducts.length, "Showing {shown} of {n} product", "Showing {shown} of {n} products", { shown: shownProducts.length })}
                </p>
              ) : null}
            </Card>
          </div>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}

function FormSection({ title, help, children }: { title: string; help?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="space-y-0.5 border-b pb-2">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        {help ? <p className="text-sm text-muted-foreground">{help}</p> : null}
      </div>
      {children}
    </section>
  )
}

function Field({ label, htmlFor, hint, small, children }: { label: string; htmlFor: string; hint?: string; small?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className={small ? "text-xs text-muted-foreground" : undefined}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}
